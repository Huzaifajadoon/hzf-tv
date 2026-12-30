/* Minimal zero-dependency WebM (EBML/Matroska) muxer for WebCodecs VideoEncoder + AudioEncoder.
   Produces spec-compliant seekable WebM with monotonic clusters, exact Duration metadata, and Cues index. */
(()=>{
'use strict';

function ebmlVint(num){
  let len=1;
  while(len<8&&num>=Math.pow(2,7*len)-1)len++;
  const b=new Uint8Array(len);
  let v=num;
  for(let i=len-1;i>=0;i--){
    b[i]=v&0xff;
    v=Math.floor(v/256);
  }
  b[0]|=(1<<(8-len));
  return b;
}

function ebmlUint(val){
  if(val===0)return new Uint8Array([0]);
  const bytes=[];
  let v=Math.floor(val);
  while(v>0){bytes.unshift(v&0xff);v=Math.floor(v/256)}
  return new Uint8Array(bytes);
}

function ebmlFloat64(val){
  const b=new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0,val,false);
  return b;
}

function ebmlAscii(str){
  const b=new Uint8Array(str.length);
  for(let i=0;i<str.length;i++)b[i]=str.charCodeAt(i)&0x7f;
  return b;
}

function ebmlId(id){
  const b=[];
  let v=id;
  while(v>0){b.unshift(v&0xff);v=Math.floor(v/256)}
  return new Uint8Array(b);
}

function concatBytes(...arrs){
  let total=0;
  for(const a of arrs)total+=a.byteLength;
  const out=new Uint8Array(total);
  let off=0;
  for(const a of arrs){out.set(a,off);off+=a.byteLength}
  return out;
}

function el(id,data){
  const idb=ebmlId(id);
  const body=Array.isArray(data)?concatBytes(...data):data;
  return concatBytes(idb,ebmlVint(body.byteLength),body);
}

function elUint(id,v){return el(id,ebmlUint(v))}
function elStr(id,s){return el(id,ebmlAscii(s))}

function makeSimpleBlock(trackNum,relTsMs,payload,keyframe){
  const header=new Uint8Array(4);
  header[0]=0x80|trackNum;
  const ts=Math.max(-32768,Math.min(32767,Math.round(relTsMs)));
  header[1]=(ts>>8)&0xff;
  header[2]=ts&0xff;
  header[3]=keyframe?0x80:0x00;
  return el(0xa3,concatBytes(header,payload));
}

class JaWebmMuxer{
  constructor({width,height,codec='V_VP9',fps=30,hasAudio=false,sampleRate=48000,channels=2,durationMs=0}={}){
    this.width=width|0;
    this.height=height|0;
    this.codec=codec;
    this.fps=fps;
    this.hasAudio=!!hasAudio;
    this.sampleRate=sampleRate|0;
    this.channels=channels|0;
    this.durationMs=Math.max(0,Number(durationMs)||0);
    this.maxTsMs=0;
    this._blocks=[];
    this._seq=0;
    this._opusHead=null;
  }
  _queueBlock(trackNum,tsMs,data,keyframe){
    const t=Math.max(0,Math.round(tsMs));
    if(t>this.maxTsMs)this.maxTsMs=t;
    const u8=data instanceof Uint8Array?data:new Uint8Array(data);
    this._blocks.push({trackNum,ts:t,data:u8,keyframe:!!keyframe,seq:this._seq++});
  }
  addVideoChunk(chunk){
    const buf=new Uint8Array(chunk.byteLength);
    chunk.copyTo(buf);
    this._queueBlock(1,chunk.timestamp/1000,buf,chunk.type==='key');
  }
  addAudioChunk(chunk,meta){
    if(!this.hasAudio)return;
    if(!this._opusHead&&meta&&meta.decoderConfig&&meta.decoderConfig.description){
      const d=meta.decoderConfig.description;
      const u8=d instanceof Uint8Array?d:new Uint8Array(d.buffer||d,d.byteOffset||0,d.byteLength||d.length);
      if(u8.byteLength>=19)this._opusHead=u8.slice();
    }
    const buf=new Uint8Array(chunk.byteLength);
    chunk.copyTo(buf);
    this._queueBlock(2,chunk.timestamp/1000,buf,true);
  }
  finalize(){
    // Sort monotonically by timestamp so interleaved VideoEncoder/AudioEncoder outputs
    // never produce backwards cluster timestamps or invalid SimpleBlock offsets.
    this._blocks.sort((a,b)=>(a.ts-b.ts)||(a.trackNum-b.trackNum)||(a.seq-b.seq));

    const clusters=[];
    const cues=[];
    let curTs=null;
    let curBlocks=[];
    const flush=()=>{
      if(curTs===null||!curBlocks.length)return;
      clusters.push({ts:curTs,bytes:el(0x1f43b675,[elUint(0xe7,curTs),...curBlocks])});
      curTs=null;
      curBlocks=[];
    };
    for(const blk of this._blocks){
      const needNew=curTs===null||(blk.trackNum===1&&blk.keyframe&&blk.ts>curTs)||(blk.ts-curTs>15000);
      if(needNew){
        flush();
        curTs=blk.ts;
        if(blk.trackNum===1&&blk.keyframe)cues.push({ts:blk.ts,clusterIdx:clusters.length});
      }
      curBlocks.push(makeSimpleBlock(blk.trackNum,blk.ts-curTs,blk.data,blk.keyframe));
    }
    flush();

    const ebmlHeader=el(0x1a45dfa3,[
      elUint(0x4286,1), // EBMLVersion
      elUint(0x42f7,1), // EBMLReadVersion
      elUint(0x42f2,4), // EBMLMaxIDLength
      elUint(0x42f3,8), // EBMLMaxSizeLength
      elStr(0x4282,'webm'), // DocType
      elUint(0x4287,4), // DocTypeVersion
      elUint(0x4285,2)  // DocTypeReadVersion
    ]);

    const finalDurMs=Math.max(this.durationMs,this.maxTsMs+(1000/Math.max(1,this.fps)));
    const info=el(0x1549a966,[
      elUint(0x2ad7b1,1000000), // TimecodeScale = 1ms
      elStr(0x4d80,'Jadoon Agency Studio'),
      elStr(0x5741,'JaWebmMuxer'),
      el(0x4489,ebmlFloat64(finalDurMs))
    ]);

    const vTrack=el(0xae,[
      elUint(0xd7,1), // TrackNumber
      elUint(0x73c5,1), // TrackUID
      elUint(0x83,1), // TrackType: video
      elStr(0x86,this.codec),
      el(0xe0,[
        elUint(0xb0,this.width),
        elUint(0xba,this.height)
      ])
    ]);

    const trackList=[vTrack];
    if(this.hasAudio){
      let opusHead=this._opusHead;
      if(!opusHead){
        // RFC 7845 minimal OpusHead private data
        opusHead=new Uint8Array(19);
        opusHead.set(ebmlAscii('OpusHead'),0);
        opusHead[8]=1; // version
        opusHead[9]=this.channels;
        const dv=new DataView(opusHead.buffer);
        dv.setUint16(10,312,true); // pre-skip (6.5ms @ 48kHz)
        dv.setUint32(12,this.sampleRate,true);
        dv.setInt16(16,0,true); // output gain
        opusHead[18]=0; // channel mapping family 0
      }
      trackList.push(el(0xae,[
        elUint(0xd7,2), // TrackNumber
        elUint(0x73c5,2), // TrackUID
        elUint(0x83,2), // TrackType: audio
        elStr(0x86,'A_OPUS'),
        elUint(0x56aa,6500000), // CodecDelay = 6.5ms
        elUint(0x56bb,80000000), // SeekPreRoll = 80ms
        el(0x63a2,opusHead),
        el(0xe1,[
          el(0xb5,ebmlFloat64(this.sampleRate)),
          elUint(0x9f,this.channels)
        ])
      ]));
    }
    const tracks=el(0x1654ae6b,trackList);

    // Exact relative positions inside Segment body for Cues
    const clusterPos=[];
    let pos=info.byteLength+tracks.byteLength;
    for(const c of clusters){
      clusterPos.push(pos);
      pos+=c.bytes.byteLength;
    }

    const cuePoints=cues.map(q=>el(0xbb,[
      elUint(0xb3,q.ts),
      el(0xb7,[
        elUint(0xf7,1),
        elUint(0xf1,clusterPos[q.clusterIdx]||0)
      ])
    ]));
    const cuesEl=cuePoints.length?el(0x1c53bb6b,cuePoints):new Uint8Array(0);

    const segBodyParts=[info,tracks,...clusters.map(c=>c.bytes)];
    if(cuesEl.byteLength)segBodyParts.push(cuesEl);
    const segment=el(0x18538067,segBodyParts);
    return new Blob([ebmlHeader,segment],{type:'video/webm'});
  }
}

window.JaWebmMuxer=JaWebmMuxer;
})();
