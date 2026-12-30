/* Jadoon Agency Studio — Data & Provider Libraries */
'use strict';
/* ====== LIBRARIES (100+ EACH, COMPACT) ====== */
const RATIOS=[['9:16 Reel',540,960],['16:9 YouTube',960,540],['1:1 Square',720,720],['4:5 Portrait',640,800],['21:9 Cinema',1008,432],['3:4 Story',600,800]];
const FPS_LIST=[24,25,30,48,50,60,120];
const QUAL_LIST=['720p HD','1080p HD','2K QHD','4K UHD'];
const BLENDS=['source-over','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'];
const SHAPES=['rect','roundrect','circle','ellipse','triangle','diamond','pentagon','hexagon','octagon','star','heart','arrow','badge','pill','frame','cross'];
const MASKS=['none','circle','ellipse','roundrect','diamond','triangle','hexagon','star','heart','inset'];
const ANIMS=['none','fade','pop','slide-up','slide-down','slide-left','slide-right','zoom-in','zoom-out','spin','bounce','pulse','tilt-in','glitch'];

/* ====== KEYFRAME SMOOTHNESS GRAPH PRESETS (CUBIC-BEZIER) ====== */
const EASING_PRESETS=[
  {id:'linear',n:'Linear',c:[0,0,1,1]},
  {id:'ease',n:'Ease',c:[0.25,0.1,0.25,1]},
  {id:'ease-in',n:'Ease In',c:[0.42,0,1,1]},
  {id:'ease-out',n:'Ease Out',c:[0,0,0.58,1]},
  {id:'ease-in-out',n:'Ease In-Out',c:[0.42,0,0.58,1]},
  {id:'smooth',n:'Smooth',c:[0.22,1,0.36,1]},
  {id:'snappy',n:'Snappy',c:[0.16,1,0.3,1]},
  {id:'overshoot',n:'Overshoot',c:[0.34,1.56,0.64,1]},
  {id:'dramatic',n:'Dramatic',c:[0.85,0,0.15,1]},
  {id:'spring',n:'Spring',c:[0.175,0.885,0.32,1.275]}
];

const FONTS=['Inter','Roboto','Poppins','Montserrat','Oswald','Raleway','Lato','Nunito','Ubuntu','Playfair Display','Merriweather','Bebas Neue','Anton','Archivo Black','Space Grotesk','DM Sans','Work Sans','Plus Jakarta Sans','Syne','Outfit','Manrope','Rubik','Kanit','Barlow','Barlow Condensed','Teko','Cinzel','Abril Fatface','Righteous','Lobster','Pacifico','Dancing Script','Great Vibes','Caveat','Shadows Into Light','Permanent Marker','Fredoka','Quicksand','Comfortaa','Josefin Sans','Bitter','Lora','Crimson Text','Libre Baskerville','Cormorant Garamond','PT Serif','Source Serif 4','Fira Sans','Open Sans','Noto Sans','Heebo','Hind','Mulish','Karla','Inconsolata','JetBrains Mono','Fira Code','Source Code Pro','Space Mono','IBM Plex Mono','IBM Plex Sans','Bungee','Russo One','Chakra Petch','Orbitron','Exo 2','Rajdhani','Saira','Audiowide','Press Start 2P','Silkscreen','Titan One','Luckiest Guy','Alfa Slab One','Patua One','Bree Serif','Arvo','Roboto Slab','Slabo 27px','Vollkorn','Domine','Spectral','EB Garamond','Tangerine','Satisfy','Sacramento','Kaushan Script','Yellowtail','Amatic SC','Indie Flower','Patrick Hand','Gloria Hallelujah','Architects Daughter','Kalam','Handlee','Courgette','Acme','Signika','Asap','Cabin','Titillium Web','Varela Round','Dosis','Catamaran'];

const LUT_BASES=['Clean','Cinema','Teal Orange','Moody','Noir','Vintage','Kodak','Fuji','Sepia','Cyber','Neon','Purple','Golden','Arctic','Warm','Cool','Matte','Fade','Punch','Drama'];
const LUT_VARS=['Soft','Pro','Deep','Bold','Film'];
const LUT_RECIPES={
  'Clean':{c:104,s:105,b:102,sep:0,h:0,g:0},
  'Cinema':{c:118,s:92,b:96,sep:12,h:-6,g:0},
  'Teal Orange':{c:120,s:122,b:99,sep:18,h:-12,g:0},
  'Moody':{c:126,s:72,b:90,sep:10,h:0,g:0},
  'Noir':{c:135,s:0,b:95,sep:0,h:0,g:100},
  'Vintage':{c:108,s:78,b:98,sep:38,h:-5,g:0},
  'Kodak':{c:115,s:114,b:101,sep:22,h:-8,g:0},
  'Fuji':{c:112,s:108,b:102,sep:8,h:6,g:0},
  'Sepia':{c:108,s:80,b:97,sep:72,h:0,g:0},
  'Cyber':{c:124,s:145,b:98,sep:10,h:28,g:0},
  'Neon':{c:128,s:165,b:104,sep:0,h:-22,g:0},
  'Purple':{c:116,s:126,b:97,sep:16,h:260,g:0},
  'Golden':{c:112,s:124,b:104,sep:34,h:-10,g:0},
  'Arctic':{c:110,s:86,b:106,sep:0,h:192,g:0},
  'Warm':{c:106,s:116,b:103,sep:24,h:-6,g:0},
  'Cool':{c:108,s:94,b:102,sep:0,h:14,g:0},
  'Matte':{c:92,s:84,b:106,sep:12,h:0,g:0},
  'Fade':{c:88,s:76,b:109,sep:14,h:0,g:0},
  'Punch':{c:132,s:128,b:100,sep:0,h:0,g:0},
  'Drama':{c:140,s:78,b:88,sep:15,h:0,g:0}
};
const LUT_SCALE={Soft:.65,Pro:1.0,Deep:1.18,Bold:1.3,Film:.92};
const LUTS=[{n:'None',f:''},...LUT_BASES.flatMap(b=>LUT_VARS.map(v=>{
  const rc=LUT_RECIPES[b],k=LUT_SCALE[v];
  const cc=Math.round(100+(rc.c-100)*k),ss=Math.max(0,Math.round(rc.g?0:100+(rc.s-100)*k)),bb=Math.round(100+(rc.b-100)*k);
  const parts=[`contrast(${cc}%)`,`saturate(${ss}%)`,`brightness(${bb}%)`];
  if(rc.g)parts.push(`grayscale(${rc.g}%)`);
  if(rc.sep)parts.push(`sepia(${Math.min(100,Math.round(rc.sep*k))}%)`);
  if(rc.h)parts.push(`hue-rotate(${Math.round(rc.h*k)}deg)`);
  return {n:`${b} ${v}`,f:parts.join(' ')};
}))];

const TR_BASES=['Cut','Fade','Slide L','Slide R','Slide U','Slide D','Zoom In','Zoom Out','Spin','Flip X','Flip Y','Wipe L','Wipe R','Blur','Flash','Glitch','Whip','Iris','Push','Dissolve'];
const TRANSITIONS=[{n:'None',t:'none'},...TR_BASES.flatMap(b=>['Fast','Smooth','Bounce','Slow','Snap'].map(v=>({n:`${b} ${v}`,t:b.toLowerCase()})))];

const FX_BASES=['Glow','Blur','RGB Split','Sharpen','Grain','Vignette','Invert','Posterize','Duotone','Halftone','Chroma','Bloom','Echo','Shake','Pulse','Scanline','CRT','VHS','Prism','Lens'];
const FX_LIB=FX_BASES.flatMap((b,i)=>['Low','Mid','High','Pro','Max'].map((v,j)=>({n:`${b} ${v}`,k:b.toLowerCase(),p:j+1,i})));

const SFX_BASES=['Whoosh','Riser','Impact','Click','Pop','Boom','Ding','Swish','Glitch','Swoosh','Sub Drop','Laser','Snap','Shutter','Blip','Pulse','Bell','Swipe','Spark','Chime'];
const SFX_LIB=SFX_BASES.flatMap((b,i)=>['Soft','Tight','Deep','Bright','Epic'].map((v,j)=>({n:`${b} ${v}`,freq:120+i*55+j*40,dur:.12+j*.14,type:['sine','triangle','sawtooth','square'][i%4]})));

const AP_BASES=['Studio Voice','Podcast','Bass Boost','Crisp','Warm','Radio','Phone','Hall','Room','Cinema','Lo-Fi','Vocal Pop','Deep','Bright','De-Ess','Punchy','Airy','Sub','Clear','Flat'];
const AUDIO_PRESETS=AP_BASES.flatMap((b,i)=>['1','2','3','4','5'].map((v,j)=>({n:`${b} ${v}`,low:((i+j)%7)-2,mid:((i*2-j)%5)-2,high:((i+j*2)%7)-3,gain:85+j*5})));

/* ====== 49 AI PROVIDERS (GROUPED: FREE | FREE-LIMIT | PAID) ====== */
// Tuple: [id, name, sub, keyUrl, apiUrl, mode, model, tier, needsKey, altModels, freeLimit]
// billingGroup derived automatically:
//   'free'       -> free-nokey & local (no API fee, unlimited local / built-in)
//   'free-limit' -> free-tier & open-source with free quotas / credits / rate limits
//   'paid'       -> paid-sota & enterprise APIs
const PROVIDERS=[
  // --- FREE · NO API KEY (BUILT-IN CLOUDFLARE WORKERS AI) ---
  ['workers_llama4','Workers AI · Llama 4','FREE · No Key · 10K/day','https://developers.cloudflare.com/workers-ai/','/api/ai','workers','@cf/meta/llama-4-scout-17b-16e-instruct','free-nokey',false,['@cf/meta/llama-4-scout-17b-16e-instruct','@cf/openai/gpt-oss-120b','@cf/deepseek-ai/deepseek-r1-distill-qwen-32b','@cf/zai-org/glm-4.7-flash','@cf/qwen/qwen3-30b-a3b','@cf/nvidia/nemotron-3-super'],'10K neurons/day'],
  ['workers_gptoss','Workers AI · GPT-OSS 120B','FREE · No Key · Open Weight','https://developers.cloudflare.com/workers-ai/','/api/ai','workers','@cf/openai/gpt-oss-120b','free-nokey',false,['@cf/openai/gpt-oss-120b','@cf/openai/gpt-oss-20b'],'10K neurons/day'],
  ['workers_deepseek','Workers AI · DeepSeek R1','FREE · No Key · Reasoning','https://developers.cloudflare.com/workers-ai/','/api/ai','workers','@cf/deepseek-ai/deepseek-r1-distill-qwen-32b','free-nokey',false,['@cf/deepseek-ai/deepseek-r1-distill-qwen-32b','@cf/qwen/qwq-32b'],'10K neurons/day'],

  // --- PAID FRONTIER SOTA (2026) ---
  ['openai','OpenAI','GPT-6.3 / 6.2 / 6.1 / 6 Family','https://platform.openai.com/api-keys','https://api.openai.com/v1/models','openai','gpt-6.3-astra','paid-sota',true,['gpt-6.3-astra','gpt-6.2-sol','gpt-6.1-terra','gpt-6-luna'],'Paid per token'],
  ['claude','Anthropic Claude','Claude Fable / Opus / Sonnet / Haiku 5','https://console.anthropic.com/settings/keys','https://api.anthropic.com/v1/messages','anthropic','claude-sonnet-5-6','paid-sota',true,['claude-fable-5-2','claude-opus-5-6','claude-sonnet-5-6','claude-haiku-5-5'],'Paid per token'],
  ['gemini','Google Gemini','Gemini 4 / Helium / 3.5 / Omni','https://aistudio.google.com/apikey','https://generativelanguage.googleapis.com/v1beta/models','gemini','gemini-4-carbon','paid-sota',true,['gemini-4-carbon','gemini-4-neon','gemini-helium','gemini-4-hydrogen','gemini-3.5-flash-lite','gemini-omni-1.2-flash'],'Free tier + Paid'],
  ['xai','xAI Grok','Grok 4.7','https://console.x.ai/','https://api.x.ai/v1/models','openai','Grok 4.7','paid-sota',true,['Grok 4.7','grok-4.7'],'Paid per token'],
  ['perplexity','Perplexity','Sonar Web Search','https://www.perplexity.ai/settings/api','https://api.perplexity.ai/chat/completions','openai','sonar','paid-sota',true,['sonar','sonar-pro','sonar-reasoning'],'Paid per request'],
  ['cohere','Cohere','Command A / R+','https://dashboard.cohere.com/api-keys','https://api.cohere.ai/compatibility/v1/models','openai','command-r-plus','paid-sota',true,['command-r-plus','command-r7b-12-2024'],'Trial limit'],

  // --- FREE TIER CLOUD ROUTERS (OPEN-SOURCE + FRONTIER) ---
  ['openrouter','OpenRouter','300+ Free & Paid Models','https://openrouter.ai/keys','https://openrouter.ai/api/v1/models','openai','deepseek/deepseek-r1:free','free-tier',true,['deepseek/deepseek-r1:free','qwen/qwen3-coder:free','google/gemma-4-31b-it:free','meta-llama/llama-4-scout:free','openai/gpt-6-luna','anthropic/claude-sonnet-5-6'],'~50 req/day free'],
  ['github','GitHub Models','Free Dev Quota · SOTA','https://github.com/marketplace/models','https://models.github.ai/inference/models','openai','openai/gpt-6-luna','free-tier',true,['openai/gpt-6-luna','deepseek/deepseek-v4-pro','meta/Llama-4-Scout-17B-16E-Instruct'],'Daily dev quota'],
  ['groq','Groq','Ultra-Fast Free Tier','https://console.groq.com/keys','https://api.groq.com/openai/v1/models','openai','openai/gpt-oss-120b','free-tier',true,['openai/gpt-oss-120b','openai/gpt-oss-20b','llama-3.3-70b-versatile','qwen/qwen3-32b'],'Free RPM limit'],
  ['cerebras','Cerebras','Wafer-Scale Free Tier','https://cloud.cerebras.ai/','https://api.cerebras.ai/v1/models','openai','gpt-oss-120b','free-tier',true,['gpt-oss-120b','llama-3.3-70b','qwen-3-32b'],'1M tok/day free'],
  ['huggingface','Hugging Face','Open-Source Router','https://huggingface.co/settings/tokens','https://router.huggingface.co/v1/models','openai','Qwen/Qwen3.6-27B','free-tier',true,['Qwen/Qwen3.6-27B','google/gemma-4-31b-it','deepseek-ai/DeepSeek-V4-Pro'],'Monthly free credit'],
  ['nvidia','NVIDIA NIM','Nemotron 3 Ultra · Free Tier','https://build.nvidia.com/','https://integrate.api.nvidia.com/v1/models','openai','nvidia/nemotron-3-super','free-tier',true,['nvidia/nemotron-3-super','nvidia/nemotron-3-ultra','meta/llama-4-scout-17b-16e-instruct'],'Free dev credits'],

  // --- OPEN-SOURCE FRONTIER LEADERS (2026) ---
  ['deepseek','DeepSeek','Flash / V4 Pro (MIT)','https://platform.deepseek.com/api_keys','https://api.deepseek.com/v1/models','openai','deepseek-flash','open-source',true,['deepseek-flash','deepseek-v4-pro'],'Low-cost API'],
  ['qwen','Alibaba Qwen','Qwen Plus / Turbo (Apache)','https://dashscope.console.aliyun.com/apiKey','https://dashscope-intl.aliyuncs.com/compatible-mode/v1/models','openai','qwen-plus','open-source',true,['qwen-plus','qwen-turbo','qwen-max'],'Free starter quota'],
  ['moonshot','Moonshot Kimi','Moonshot v1','https://platform.moonshot.ai/console/api-keys','https://api.moonshot.ai/v1/models','openai','moonshot-v1-8k','open-source',true,['moonshot-v1-8k','moonshot-v1-32k'],'Trial credits'],
  ['zhipu','Z.ai / Zhipu GLM','GLM-4 Flash / Plus','https://open.bigmodel.cn/usercenter/apikeys','https://open.bigmodel.cn/api/paas/v4/models','openai','glm-4-flash','open-source',true,['glm-4-flash','glm-4-plus'],'Flash free limit'],
  ['minimax','MiniMax','MiniMax Text-01 / ABAB','https://www.minimaxi.com/platform','https://api.minimaxi.chat/v1/models','openai','abab6.5s-chat','open-source',true,['abab6.5s-chat','MiniMax-Text-01'],'Trial quota'],
  ['mistral','Mistral AI','Large 4 / 5 Flash / Voxtral','https://console.mistral.ai/api-keys/','https://api.mistral.ai/v1/models','openai','mistral-large-4','open-source',true,['mistral-large-4','mistral-5-flash','Voxtral'],'Free tier limit'],
  ['together','Together AI','Open-Weight Cloud','https://api.together.xyz/settings/api-keys','https://api.together.xyz/v1/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro','meta-llama/Llama-4-Scout-17B-16E-Instruct','Qwen/Qwen3.6-27B'],'Starter credit'],
  ['fireworks','Fireworks AI','Fast Open Models','https://fireworks.ai/account/api-keys','https://api.fireworks.ai/inference/v1/models','openai','accounts/fireworks/models/deepseek-v4-pro','open-source',true,['accounts/fireworks/models/deepseek-v4-pro','accounts/fireworks/models/llama4-scout-instruct'],'Starter credit'],
  ['sambanova','SambaNova','RDU Fast Inference','https://cloud.sambanova.ai/apis','https://api.sambanova.ai/v1/models','openai','Meta-Llama-3.3-70B-Instruct','open-source',true,['Meta-Llama-3.3-70B-Instruct','DeepSeek-R1'],'Free tier RPM'],
  ['deepinfra','DeepInfra','Serverless GPU Open','https://deepinfra.com/dash/api_keys','https://api.deepinfra.com/v1/openai/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro','Qwen/Qwen3.6-27B','google/gemma-4-31b-it'],'Pay-as-you-go'],
  ['siliconflow','SiliconFlow','Fast Open-Weight Hub','https://cloud.siliconflow.cn/account/ak','https://api.siliconflow.cn/v1/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro','Qwen/Qwen3.6-27B'],'Free small models'],
  ['novita','Novita AI','OpenAI-Compat GPU','https://novita.ai/settings/key-management','https://api.novita.ai/v3/openai/models','openai','meta-llama/llama-3.3-70b-instruct','open-source',true,['meta-llama/llama-3.3-70b-instruct'],'Trial credit'],
  ['hyperbolic','Hyperbolic','Low-Cost Open GPU','https://app.hyperbolic.xyz/','https://api.hyperbolic.xyz/v1/models','openai','deepseek-ai/DeepSeek-R1','open-source',true,['deepseek-ai/DeepSeek-R1'],'Trial credit'],
  ['featherless','Featherless','Serverless Open Weights','https://featherless.ai/','https://api.featherless.ai/v1/models','openai','meta-llama/Llama-3.3-70B-Instruct','open-source',true,['meta-llama/Llama-3.3-70B-Instruct'],'Plan-based limit'],
  ['chutes','Chutes AI','Decentralized Open AI','https://chutes.ai/','https://api.chutes.ai/v1/models','openai','deepseek-ai/DeepSeek-V3','open-source',true,['deepseek-ai/DeepSeek-V3'],'Free quota'],
  ['yi','01.AI Yi','Yi Lightning','https://platform.lingyiwanwu.com/apikeys','https://api.lingyiwanwu.com/v1/models','openai','yi-lightning','open-source',true,['yi-lightning'],'Starter credit'],
  ['ai21','AI21 Labs','Jamba Enterprise','https://studio.ai21.com/account/api-key','https://api.ai21.com/studio/v1/models','openai','jamba-mini','open-source',true,['jamba-mini'],'Trial limit'],
  ['baichuan','Baichuan','Baichuan 4','https://platform.baichuan-ai.com/console/apikey','https://api.baichuan-ai.com/v1/models','openai','Baichuan4','open-source',true,['Baichuan4'],'Trial credit'],
  ['stepfun','StepFun','Step-2','https://platform.stepfun.com/interface-key','https://api.stepfun.com/v1/models','openai','step-2-16k','open-source',true,['step-2-16k'],'Trial credit'],
  ['anyscale','Anyscale','Ray Endpoints','https://console.anyscale.com/','https://api.endpoints.anyscale.com/v1/models','openai','meta-llama/Meta-Llama-3-70B-Instruct','open-source',true,['meta-llama/Meta-Llama-3-70B-Instruct'],'Paid API'],
  ['baseten','Baseten','Open Model Hosting','https://app.baseten.co/settings/api_keys','https://inference.baseten.co/v1/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro'],'Trial credit'],

  // --- LOCAL / SELF-HOSTED (100% FREE, OFFLINE, PRIVATE) ---
  ['ollama','Ollama Local','FREE · Local Open-Source','https://ollama.com/download','http://localhost:11434/v1/models','custom','gemma4:12b','local',false,['gemma4:12b','gemma4:31b','qwen3.6:27b','deepseek-r1:14b','llama3.2'],'Unlimited offline'],
  ['lmstudio','LM Studio','FREE · Local Desktop GUI','https://lmstudio.ai/','http://localhost:1234/v1/models','custom','local-model','local',false,['local-model'],'Unlimited offline'],
  ['jan','Jan Local','FREE · Offline Desktop AI','https://jan.ai/','http://localhost:1337/v1/models','custom','gemma4-12b','local',false,['gemma4-12b'],'Unlimited offline'],
  ['vllm','vLLM Server','FREE · Self-Hosted GPU','https://docs.vllm.ai/','http://localhost:8000/v1/models','custom','Qwen/Qwen3.6-27B','local',false,['Qwen/Qwen3.6-27B'],'Unlimited local'],
  ['litellm','LiteLLM Proxy','Unified AI Gateway','https://docs.litellm.ai/','http://localhost:4000/v1/models','custom','gpt-6-luna','local',true,['gpt-6-luna'],'Self-hosted'],

  // --- ENTERPRISE / PROXY ---
  ['vertex','Google Vertex','GCP Enterprise','https://console.cloud.google.com/vertex-ai','','proxy','gemini-3.8-flash','paid-sota',true,['gemini-3.8-flash'],'Enterprise billed'],
  ['azure','Azure OpenAI','Microsoft Enterprise','https://portal.azure.com/','','proxy','gpt-5.6-sol','paid-sota',true,['gpt-5.6-sol'],'Enterprise billed'],
  ['bedrock','AWS Bedrock','Multi-Model Enterprise','https://console.aws.amazon.com/bedrock/','','proxy','anthropic.claude-sonnet-5-6','paid-sota',true,['anthropic.claude-sonnet-5-6'],'Enterprise billed'],
  ['ibm','IBM watsonx','Granite Enterprise','https://cloud.ibm.com/iam/apikeys','','proxy','ibm/granite-4-micro','open-source',true,['ibm/granite-4-micro'],'Enterprise billed'],
  ['databricks','Databricks','Mosaic AI','https://accounts.cloud.databricks.com/','','proxy','databricks-meta-llama','paid-sota',true,['databricks-meta-llama'],'Enterprise billed'],
  ['snowflake','Snowflake','Cortex AI','https://app.snowflake.com/','','proxy','llama4-scout','paid-sota',true,['llama4-scout'],'Enterprise billed'],
  ['replicate','Replicate','Model Cloud','https://replicate.com/account/api-tokens','','proxy','meta/meta-llama-3-70b','open-source',true,['meta/meta-llama-3-70b'],'Pay per run'],
  ['webhook','Custom Webhook','Any OpenAI REST API','https://developers.cloudflare.com/workers/','','webhook','gpt-6-luna','local',false,['gpt-6-luna','custom'],'Custom endpoint']
].map(([id,name,sub,keyUrl,apiUrl,mode,model,tier,needsKey,altModels,freeLimit])=>{
  const billingGroup=(id==='gemini'||tier==='free-tier'||(tier==='open-source'&&/free|trial|starter/i.test(freeLimit||'')))?'free-limit'
    :(tier==='free-nokey'||tier==='local')?'free'
    :'paid';
  return {id,name,sub,keyUrl,apiUrl,mode,model,tier,needsKey,altModels:altModels||[model],freeLimit:freeLimit||'',billingGroup};
});

const TIER_LABELS={'free-nokey':'FREE · NO KEY','free-tier':'FREE LIMIT','open-source':'OPEN SOURCE','paid-sota':'PAID SOTA','local':'LOCAL / FREE'};
const BILLING_LABELS={'free':'FREE','free-limit':'FREE LIMIT','paid':'PAID'};
const BROWSER_AI_MODELS={
  transformersCdn:'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2',
  captions:[
    {id:'whisper-tiny',label:'Whisper Tiny (Fast · ~40 MB)',model:'Xenova/whisper-tiny',device:'wasm'},
    {id:'whisper-base',label:'Whisper Base (Balanced · ~75 MB)',model:'onnx-community/whisper-base',device:'wasm'},
    {id:'whisper-turbo',label:'Whisper v3 Turbo (WebGPU · ~150+ MB)',model:'onnx-community/whisper-large-v3-turbo',device:'webgpu'}
  ],
  matting:[
    {id:'modnet',label:'MODNet (Portrait Matting)',model:'Xenova/modnet',device:'wasm'},
    {id:'birefnet',label:'BiRefNet Lite (Subject Cutout)',model:'onnx-community/BiRefNet_lite',device:'webgpu'},
    {id:'matanyone2',label:'MatAnyone 2 (Optional Backend)',model:'pq-yang/matanyone2',device:'backend'}
  ],
  stems:[
    {id:'htdemucs',label:'HTDemucs v4 (WebGPU Stems)',model:'timcsy/demucs-web',device:'webgpu'}
  ]
};
const AGENT_RECIPES=[
  {n:'Viral 9:16 Hook',cmd:'ratio 9:16; bg linear-gradient(135deg,#2a0e5a,#090412); add text "STOP SCROLLING"; font Anton; size 68; color #ffffff; glow 28; anim pop; easing smooth; add sfx whoosh'},
  {n:'Cinematic Grade',cmd:'lut cinema pro; contrast 114; vignette 38; fadein 0.4; fadeout 0.5; easing ease-in-out'},
  {n:'Clean Podcast Title',cmd:'ratio 16:9; add text "EPISODE 01"; font Oswald; size 58; color #f8f5ff; pill on; fill rgba(20,10,36,0.82); audio studio voice 1; anim slide-up'},
  {n:'Neon Cyber Intro',cmd:'bg linear-gradient(135deg,#190533,#04020a); add text "NEXT LEVEL"; font Orbitron; size 56; color #d6bcff; glow 38; fx rgb split mid; anim glitch; easing overshoot; add sfx laser'}
];

/* ====== COMMAND DICTIONARY (FULL APP COVERAGE, CATEGORIZED & COPYABLE) ====== */
const CMD_DOCS=[
  // Create
  ['add text "Hello"','Add text clip on top layer','Create'],
  ['add shape star','Add vector shape (16 shapes)','Create'],
  ['add sfx whoosh','Drop synthesized SFX on SFX track','Create'],
  ['add track visual','Select spare layer or add new visual / sound track','Create'],
  // Project & Export
  ['new project "Reel 1"','Create and open a new project','Project'],
  ['open project "Project 1"','Open an existing saved project by name','Project'],
  ['rename project "My Edit"','Rename the active project','Project'],
  ['duplicate project','Duplicate the active project','Project'],
  ['delete project','Delete the active project and return to Hub','Project'],
  ['hub','Return to the Projects Hub','Project'],
  ['ratio 9:16','Switch ratio (9:16, 16:9, 1:1, 4:5, 21:9)','Project'],
  ['bg #120624','Set canvas background color/gradient','Project'],
  ['fps 60','Set FPS (24–60 export; 120 timeline-only clamped to 60)','Project'],
  ['export png','Save current frame as PNG','Project'],
  ['save frame','Alias for export png','Project'],
  ['export json','Export timeline metadata (.json, no media)','Project'],
  ['export mp4','Export MP4 video (H.264 + AAC via mp4-muxer, WebM fallback)','Project'],
  ['export webm','Export WebM video (WebCodecs + SFX mix)','Project'],
  ['export zip','Export full project backup (.zip with media blobs, v3)','Project'],
  ['backup zip','Alias for export zip','Project'],
  ['copy debug','Copy app version, capabilities & recent crash log','Project'],
  ['export srt','Export caption subtitles (.srt)','Project'],
  // Timeline
  ['play','Play timeline','Timeline'],
  ['pause','Pause timeline','Timeline'],
  ['seek 2.5','Jump playhead to seconds','Timeline'],
  ['speed 1.5','Set global timeline preview speed (0.25–4)','Timeline'],
  ['clip speed 0.5','Set selected video/audio clip slow-mo/speed (0.25–4)','Transform'],
  ['split','Split selected clip at playhead (snaps 1fr inside boundaries)','Timeline'],
  ['delete left','Trim left of playhead','Timeline'],
  ['delete right','Trim right of playhead','Timeline'],
  ['delete','Delete selected clip','Timeline'],
  ['duplicate','Duplicate selected clip','Timeline'],
  ['select "Jadoon"','Select clip by name','Timeline'],
  ['select layer L1','Select first clip on track ID','Timeline'],
  ['next clip','Select next clip on timeline','Timeline'],
  ['prev clip','Select previous clip on timeline','Timeline'],
  ['start 1.5','Set selected clip start time (sec)','Timeline'],
  ['duration 3.2','Set selected clip duration (sec)','Timeline'],
  ['offset 0.5','Set media source offset (sec)','Timeline'],
  ['rename "Title"','Rename selected clip','Timeline'],
  ['track hide L1','Hide track visibility','Timeline'],
  ['track show L1','Show track visibility','Timeline'],
  ['track up', 'Move active layer one step up in stacking order', 'Timeline'],
  ['track down', 'Move active layer one step down in stacking order', 'Timeline'],
  ['track select L2','Set active target layer (highlights header & pill)','Timeline'],
  ['track lock L1','Lock track from edits','Timeline'],
  ['track unlock L1','Unlock track for edits','Timeline'],
  ['delete track L4','Remove empty/specific track','Timeline'],
  ['snap on','Enable timeline snap','Timeline'],
  ['snap off','Disable timeline snap','Timeline'],
  ['zoom 140','Timeline zoom % (40–260)','Timeline'],
  ['fit','Reset timeline zoom to 100%','Timeline'],
  ['unit frames','Timecode unit: FRAMES or SEC','Timeline'],
  ['undo','Undo last change','Timeline'],
  ['redo','Redo undone change','Timeline'],
  ['reset clip','Reset selected clip transforms/filters','Timeline'],
  ['clear all','Remove all clips from timeline','Timeline'],
  // Transform
  ['move 0 -80','Move X Y offset from center','Transform'],
  ['scale 120','Scale % (10–300)','Transform'],
  ['rotate 15','Rotate degrees','Transform'],
  ['tiltx 20','3D Tilt X-Axis (-75 to 75)','Transform'],
  ['tilty -20','3D Tilt Y-Axis (-75 to 75)','Transform'],
  ['opacity 85','Opacity % (0–100)','Transform'],
  ['flip h','Flip horizontal','Transform'],
  ['flip v','Flip vertical','Transform'],
  ['blend screen','Blend mode (16 modes)','Transform'],
  ['crop 10 10 5 5','Crop Top Bottom Left Right %','Transform'],
  ['mask circle','Apply shape mask (10 masks)','Transform'],
  ['shape star','Change selected shape type','Transform'],
  ['radius 24','Corner radius px (0–120)','Transform'],
  ['feather 12','Mask edge feather px (0–40)','Transform'],
  ['canvas lock','Lock stage canvas selection','Transform'],
  ['canvas unlock','Unlock stage canvas selection','Transform'],
  // Text
  ['text "New Title"','Edit selected text','Text'],
  ['font Oswald','Apply font from 104 fonts','Text'],
  ['color #d6bcff','Set selected clip text/primary color','Text'],
  ['fill #2b1452','Set shape/pill fill color','Text'],
  ['strokecolor #ffffff','Set stroke outline color','Text'],
  ['size 52','Set text size px','Text'],
  ['weight 800','Text weight (300–900)','Text'],
  ['align center','Text align (left, center, right)','Text'],
  ['spacing 4','Letter spacing px','Text'],
  ['lineheight 1.2','Line height multiplier (0.8–2.2)','Text'],
  ['shadow 20','Shadow blur px','Text'],
  ['glow 25','Glow blur px','Text'],
  ['stroke 3','Stroke width px','Text'],
  ['pill on','Enable text background pill','Text'],
  ['pill off','Disable text background pill','Text'],
  // Color & FX
  ['lut cinema','Apply LUT from 101 LUTs','Color & FX'],
  ['fx glow','Apply FX from 100 FX','Color & FX'],
  ['bright 115','Brightness % (20–200)','Color & FX'],
  ['contrast 120','Contrast % (20–200)','Color & FX'],
  ['sat 140','Saturation % (0–250)','Color & FX'],
  ['hue 30','Hue rotate degrees','Color & FX'],
  ['blur 4','Blur px (0–20)','Color & FX'],
  ['vignette 40','Vignette % (0–100)','Color & FX'],
  ['chroma #00ff00 38','Apply chroma key background removal','Color & FX'],
  ['chroma off','Disable chroma key removal','Color & FX'],
  // Transitions & Anim
  ['transition slide','Apply entry transition (101 presets)','Anim'],
  ['trin fade','Set entry transition','Anim'],
  ['trout zoom','Set exit transition','Anim'],
  ['trdur 0.6','Transition duration sec','Anim'],
  ['anim pop','Apply animation (14 styles)','Anim'],
  // Keyframes & Smoothness Graph
  ['keyframe','Add keyframe at playhead','Keyframes'],
  ['keyframe clear','Clear all keyframes on selected clip','Keyframes'],
  ['keyframe delete 0','Delete keyframe by index','Keyframes'],
  ['easing smooth','Set keyframe smoothness preset','Keyframes'],
  ['curve 0.22 1 0.36 1','Set custom cubic-bezier curve','Keyframes'],
  ['graph open','Open keyframe smoothness graph editor','Keyframes'],
  ['graph close','Close inspector / graph sheet','Keyframes'],
  // Audio & SFX
  ['audio warm','Apply audio preset from 100 presets','Audio'],
  ['volume 80','Set clip volume % (0–200)','Audio'],
  ['mute','Toggle clip mute','Audio'],
  ['fadein 0.3','Audio fade in sec','Audio'],
  ['fadeout 0.4','Audio fade out sec','Audio'],
  ['pan -20','Audio pan (-100 to 100)','Audio'],
  ['eq 2 0 4','Audio EQ Low Mid High dB','Audio'],
  ['isolate voice','Apply Web Audio voice isolation EQ','Audio'],
  ['isolate music','Apply Web Audio music isolation EQ','Audio'],
  ['isolate flat','Reset audio isolator EQ to flat','Audio'],
  // AI Tools & Agents
  ['captions "First line | Second line"','Add caption clips to Layer 3','AI'],
  ['agent tier all','Show all AI agents','AI'],
  ['agent tier free','Show Free Agents (unlimited/no-key/local)','AI'],
  ['agent tier free-limit','Show Free-Limit Agents (quotas/credits)','AI'],
  ['agent tier paid','Show Paid Agents (SOTA/enterprise)','AI'],
  ['agent select workers_llama4','Select active AI agent provider','AI'],
  ['agent verify','Verify active AI agent connection','AI'],
  ['agent run "Make a bold intro"','Run active AI agent with prompt','AI'],
  // Auth & Views
  ['auth','Open Google Login & Agent Auth panel','Auth'],
  ['profile "Huzaifa"','Update local creator profile name','Auth'],
  ['logout','Sign out of current session','Auth'],
  ['edit anim','Open inspector tab (transform/crop/fx/color/text/tr/audio/anim)','View'],
  ['ai refs','Open Jadoon AI References & Skill Groups tab','View'],
  ['copy ai prompt','Copy complete AI chatbot instructions with active reference skill','AI'],
  ['ref list','List all Reference Groups and file counts','References'],
  ['ref select "My Style"','Activate a Reference Group for AI agents','References'],
  ['ref clear','Clear pinned Reference Group (use auto-match)','References'],
  ['ref save "My Workflow"','Save last executed command workflow as a new Reference Group','References'],
  ['ai agents','Open Jadoon AI tab (free/dict/tools/refs/agents)','View'],
  // Layer Targeting, Grouping & Reordering
  ['on L2 scale 120','Run any command targeting a specific layer','Timeline'],
  ['all clips opacity 80','Run any command across all unlocked clips','Timeline'],
  ['split all','Split all unlocked clips at playhead','Timeline'],
  ['merge','Group/merge selected visual or sound clips into one clip','Timeline'],
  ['unmerge','Break a merged/grouped clip back into individual clips','Timeline'],
  ['extract audio','Detach a video clip sound into the Sound layer','Timeline'],
  ['layer up','Move selected clip one visual/audio layer up','Timeline'],
  ['layer down','Move selected clip one layer down','Timeline'],
  ['move layer L1','Move selected clip to a specific track ID','Timeline'],
  // Parameterized Keyframes
  ['keyframe x=10 y=-20 scale=120 rot=0 opacity=80 at 1.5s','Add keyframe with exact values and time','Keyframes'],
  // Real Browser-Side AI & Pro Chroma
  ['chroma pro #00ff00 38 15 40','Pro YCbCr/HSL chroma key (color tol feather spill)','Color & FX'],
  ['ai captions auto','Transcribe selected audio/video via Whisper WebGPU/WASM','AI'],
  ['ai matting modnet','Run AI subject matting (modnet/birefnet/matanyone2)','AI'],
  ['ai eq', 'Open 3-band Equalizer (Audio inspector tab)', 'Audio'],
  ['ai stems','Separate vocals & instrumental via HTDemucs v4','AI'],
  // Google Drive Sync
  ['drive connect','Sign in with Google Drive scope (drive.file)','Auth'],
  ['drive sync','Sync references & project JSONs to Drive folder','Auth'],
  ['drive status','Show Google Drive sync status','Auth']
];
