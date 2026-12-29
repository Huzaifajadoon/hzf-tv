/* Jadoon Agency Studio — Data & Provider Libraries (v3.2) */
'use strict';
/* ====== LIBRARIES (100+ EACH, COMPACT) ====== */
const RATIOS=[['9:16 Reel',540,960],['16:9 YouTube',960,540],['1:1 Square',720,720],['4:5 Portrait',640,800],['21:9 Cinema',1008,432],['3:4 Story',600,800]];
const FPS_LIST=[24,25,30,48,50,60,120];
const QUAL_LIST=['720p HD','1080p HD','2K QHD','4K UHD'];
const BLENDS=['source-over','multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity'];
const SHAPES=['rect','roundrect','circle','ellipse','triangle','diamond','pentagon','hexagon','octagon','star','heart','arrow','badge','pill','frame','cross'];
const MASKS=['none','circle','ellipse','roundrect','diamond','triangle','hexagon','star','heart','inset'];
const ANIMS=['none','fade','pop','slide-up','slide-down','slide-left','slide-right','zoom-in','zoom-out','spin','bounce','pulse','tilt-in','glitch'];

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

/* ====== 49 AI PROVIDERS (2026 SOTA: FREE OPEN-SOURCE + PAID + LOCAL) ====== */
// Tuple: [id, name, sub, keyUrl, apiUrl, mode, model, tier, needsKey, altModels]
// Tiers: 'free-nokey' | 'free-tier' | 'open-source' | 'paid-sota' | 'local'
const PROVIDERS=[
  // --- FREE · NO API KEY (BUILT-IN CLOUDFLARE WORKERS AI) ---
  ['workers_llama4','Workers AI · Llama 4','FREE · No Key · 10K/day','https://developers.cloudflare.com/workers-ai/','/api/ai','workers','@cf/meta/llama-4-scout-17b-16e-instruct','free-nokey',false,['@cf/meta/llama-4-scout-17b-16e-instruct','@cf/openai/gpt-oss-120b','@cf/deepseek-ai/deepseek-r1-distill-qwen-32b','@cf/zai-org/glm-4.7-flash','@cf/qwen/qwen3-30b-a3b','@cf/nvidia/nemotron-3-super']],
  ['workers_gptoss','Workers AI · GPT-OSS 120B','FREE · No Key · Open Weight','https://developers.cloudflare.com/workers-ai/','/api/ai','workers','@cf/openai/gpt-oss-120b','free-nokey',false,['@cf/openai/gpt-oss-120b','@cf/openai/gpt-oss-20b']],
  ['workers_deepseek','Workers AI · DeepSeek R1','FREE · No Key · Reasoning','https://developers.cloudflare.com/workers-ai/','/api/ai','workers','@cf/deepseek-ai/deepseek-r1-distill-qwen-32b','free-nokey',false,['@cf/deepseek-ai/deepseek-r1-distill-qwen-32b','@cf/qwen/qwq-32b']],

  // --- PAID FRONTIER SOTA (2026) ---
  ['openai','OpenAI','GPT-4.1 / o4 Family','https://platform.openai.com/api-keys','https://api.openai.com/v1/models','openai','gpt-4.1-mini','paid-sota',true,['gpt-4.1-mini','gpt-4.1','gpt-4o-mini','o4-mini']],
  ['claude','Anthropic Claude','Claude Sonnet 4 / Haiku','https://console.anthropic.com/settings/keys','https://api.anthropic.com/v1/messages','anthropic','claude-sonnet-4-20250514','paid-sota',true,['claude-sonnet-4-20250514','claude-3-5-haiku-latest','claude-3-7-sonnet-latest']],
  ['gemini','Google Gemini','Gemini 2.5 Flash · Free Tier','https://aistudio.google.com/apikey','https://generativelanguage.googleapis.com/v1beta/models','gemini','gemini-2.5-flash','paid-sota',true,['gemini-2.5-flash','gemini-2.5-pro','gemini-2.0-flash']],
  ['xai','xAI Grok','Grok 3 / Mini','https://console.x.ai/','https://api.x.ai/v1/models','openai','grok-3-mini','paid-sota',true,['grok-3-mini','grok-3','grok-2-latest']],
  ['perplexity','Perplexity','Sonar Web Search','https://www.perplexity.ai/settings/api','https://api.perplexity.ai/chat/completions','openai','sonar','paid-sota',true,['sonar','sonar-pro','sonar-reasoning']],
  ['cohere','Cohere','Command A / R+','https://dashboard.cohere.com/api-keys','https://api.cohere.ai/compatibility/v1/models','openai','command-r-plus','paid-sota',true,['command-r-plus','command-r7b-12-2024']],

  // --- FREE TIER CLOUD ROUTERS (OPEN-SOURCE + FRONTIER) ---
  ['openrouter','OpenRouter','300+ Free & Paid Models','https://openrouter.ai/keys','https://openrouter.ai/api/v1/models','openai','deepseek/deepseek-r1:free','free-tier',true,['deepseek/deepseek-r1:free','qwen/qwen3-coder:free','google/gemma-4-31b-it:free','meta-llama/llama-4-scout:free','openai/gpt-6-luna','anthropic/claude-sonnet-5-6']],
  ['github','GitHub Models','Free Dev Quota · SOTA','https://github.com/marketplace/models','https://models.github.ai/inference/models','openai','openai/gpt-4.1-mini','free-tier',true,['openai/gpt-4.1-mini','deepseek/DeepSeek-R1','meta/Llama-4-Scout-17B-16E-Instruct']],
  ['groq','Groq','Ultra-Fast Free Tier','https://console.groq.com/keys','https://api.groq.com/openai/v1/models','openai','openai/gpt-oss-120b','free-tier',true,['openai/gpt-oss-120b','openai/gpt-oss-20b','llama-3.3-70b-versatile','qwen/qwen3-32b']],
  ['cerebras','Cerebras','Wafer-Scale Free Tier','https://cloud.cerebras.ai/','https://api.cerebras.ai/v1/models','openai','gpt-oss-120b','free-tier',true,['gpt-oss-120b','llama-3.3-70b','qwen-3-32b']],
  ['huggingface','Hugging Face','Open-Source Router','https://huggingface.co/settings/tokens','https://router.huggingface.co/v1/models','openai','Qwen/Qwen3.6-27B','free-tier',true,['Qwen/Qwen3.6-27B','google/gemma-4-31b-it','deepseek-ai/DeepSeek-V4-Pro']],
  ['nvidia','NVIDIA NIM','Nemotron 3 Ultra · Free Tier','https://build.nvidia.com/','https://integrate.api.nvidia.com/v1/models','openai','nvidia/nemotron-3-super','free-tier',true,['nvidia/nemotron-3-super','nvidia/nemotron-3-ultra','meta/llama-4-scout-17b-16e-instruct']],

  // --- OPEN-SOURCE FRONTIER LEADERS (2026) ---
  ['deepseek','DeepSeek','V3 / R1 Reasoner (MIT)','https://platform.deepseek.com/api_keys','https://api.deepseek.com/v1/models','openai','deepseek-chat','open-source',true,['deepseek-chat','deepseek-reasoner']],
  ['qwen','Alibaba Qwen','Qwen Plus / Turbo (Apache)','https://dashscope.console.aliyun.com/apiKey','https://dashscope-intl.aliyuncs.com/compatible-mode/v1/models','openai','qwen-plus','open-source',true,['qwen-plus','qwen-turbo','qwen-max']],
  ['moonshot','Moonshot Kimi','Moonshot v1','https://platform.moonshot.ai/console/api-keys','https://api.moonshot.ai/v1/models','openai','moonshot-v1-8k','open-source',true,['moonshot-v1-8k','moonshot-v1-32k']],
  ['zhipu','Z.ai / Zhipu GLM','GLM-4 Flash / Plus','https://open.bigmodel.cn/usercenter/apikeys','https://open.bigmodel.cn/api/paas/v4/models','openai','glm-4-flash','open-source',true,['glm-4-flash','glm-4-plus']],
  ['minimax','MiniMax','MiniMax Text-01 / ABAB','https://www.minimaxi.com/platform','https://api.minimaxi.chat/v1/models','openai','abab6.5s-chat','open-source',true,['abab6.5s-chat','MiniMax-Text-01']],
  ['mistral','Mistral AI','Mistral Small 4 / Large','https://console.mistral.ai/api-keys/','https://api.mistral.ai/v1/models','openai','mistral-small-latest','open-source',true,['mistral-small-latest','codestral-latest','mistral-large-latest']],
  ['together','Together AI','Open-Weight Cloud','https://api.together.xyz/settings/api-keys','https://api.together.xyz/v1/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro','meta-llama/Llama-4-Scout-17B-16E-Instruct','Qwen/Qwen3.6-27B']],
  ['fireworks','Fireworks AI','Fast Open Models','https://fireworks.ai/account/api-keys','https://api.fireworks.ai/inference/v1/models','openai','accounts/fireworks/models/deepseek-v4-pro','open-source',true,['accounts/fireworks/models/deepseek-v4-pro','accounts/fireworks/models/llama4-scout-instruct']],
  ['sambanova','SambaNova','RDU Fast Inference','https://cloud.sambanova.ai/apis','https://api.sambanova.ai/v1/models','openai','Meta-Llama-3.3-70B-Instruct','open-source',true,['Meta-Llama-3.3-70B-Instruct','DeepSeek-R1']],
  ['deepinfra','DeepInfra','Serverless GPU Open','https://deepinfra.com/dash/api_keys','https://api.deepinfra.com/v1/openai/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro','Qwen/Qwen3.6-27B','google/gemma-4-31b-it']],
  ['siliconflow','SiliconFlow','Fast Open-Weight Hub','https://cloud.siliconflow.cn/account/ak','https://api.siliconflow.cn/v1/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro','Qwen/Qwen3.6-27B']],
  ['novita','Novita AI','OpenAI-Compat GPU','https://novita.ai/settings/key-management','https://api.novita.ai/v3/openai/models','openai','meta-llama/llama-3.3-70b-instruct','open-source',true,['meta-llama/llama-3.3-70b-instruct']],
  ['hyperbolic','Hyperbolic','Low-Cost Open GPU','https://app.hyperbolic.xyz/','https://api.hyperbolic.xyz/v1/models','openai','deepseek-ai/DeepSeek-R1','open-source',true,['deepseek-ai/DeepSeek-R1']],
  ['featherless','Featherless','Serverless Open Weights','https://featherless.ai/','https://api.featherless.ai/v1/models','openai','meta-llama/Llama-3.3-70B-Instruct','open-source',true,['meta-llama/Llama-3.3-70B-Instruct']],
  ['chutes','Chutes AI','Decentralized Open AI','https://chutes.ai/','https://api.chutes.ai/v1/models','openai','deepseek-ai/DeepSeek-V3','open-source',true,['deepseek-ai/DeepSeek-V3']],
  ['yi','01.AI Yi','Yi Lightning','https://platform.lingyiwanwu.com/apikeys','https://api.lingyiwanwu.com/v1/models','openai','yi-lightning','open-source',true,['yi-lightning']],
  ['ai21','AI21 Labs','Jamba Enterprise','https://studio.ai21.com/account/api-key','https://api.ai21.com/studio/v1/models','openai','jamba-mini','open-source',true,['jamba-mini']],
  ['baichuan','Baichuan','Baichuan 4','https://platform.baichuan-ai.com/console/apikey','https://api.baichuan-ai.com/v1/models','openai','Baichuan4','open-source',true,['Baichuan4']],
  ['stepfun','StepFun','Step-2','https://platform.stepfun.com/interface-key','https://api.stepfun.com/v1/models','openai','step-2-16k','open-source',true,['step-2-16k']],
  ['anyscale','Anyscale','Ray Endpoints','https://console.anyscale.com/','https://api.endpoints.anyscale.com/v1/models','openai','meta-llama/Meta-Llama-3-70B-Instruct','open-source',true,['meta-llama/Meta-Llama-3-70B-Instruct']],
  ['baseten','Baseten','Open Model Hosting','https://app.baseten.co/settings/api_keys','https://inference.baseten.co/v1/models','openai','deepseek-ai/DeepSeek-V4-Pro','open-source',true,['deepseek-ai/DeepSeek-V4-Pro']],

  // --- LOCAL / SELF-HOSTED (100% FREE, OFFLINE, PRIVATE) ---
  ['ollama','Ollama Local','FREE · Local Open-Source','https://ollama.com/download','http://localhost:11434/v1/models','custom','gemma4:12b','local',false,['gemma4:12b','gemma4:31b','qwen3.6:27b','deepseek-r1:14b','llama3.2']],
  ['lmstudio','LM Studio','FREE · Local Desktop GUI','https://lmstudio.ai/','http://localhost:1234/v1/models','custom','local-model','local',false,['local-model']],
  ['jan','Jan Local','FREE · Offline Desktop AI','https://jan.ai/','http://localhost:1337/v1/models','custom','gemma4-12b','local',false,['gemma4-12b']],
  ['vllm','vLLM Server','FREE · Self-Hosted GPU','https://docs.vllm.ai/','http://localhost:8000/v1/models','custom','Qwen/Qwen3.6-27B','local',false,['Qwen/Qwen3.6-27B']],
  ['litellm','LiteLLM Proxy','Unified AI Gateway','https://docs.litellm.ai/','http://localhost:4000/v1/models','custom','gpt-6-luna','local',true,['gpt-6-luna']],

  // --- ENTERPRISE / PROXY ---
  ['vertex','Google Vertex','GCP Enterprise','https://console.cloud.google.com/vertex-ai','','proxy','gemini-3.8-flash','paid-sota',true,['gemini-3.8-flash']],
  ['azure','Azure OpenAI','Microsoft Enterprise','https://portal.azure.com/','','proxy','gpt-5.6-sol','paid-sota',true,['gpt-5.6-sol']],
  ['bedrock','AWS Bedrock','Multi-Model Enterprise','https://console.aws.amazon.com/bedrock/','','proxy','anthropic.claude-sonnet-5-6','paid-sota',true,['anthropic.claude-sonnet-5-6']],
  ['ibm','IBM watsonx','Granite Enterprise','https://cloud.ibm.com/iam/apikeys','','proxy','ibm/granite-4-micro','open-source',true,['ibm/granite-4-micro']],
  ['databricks','Databricks','Mosaic AI','https://accounts.cloud.databricks.com/','','proxy','databricks-meta-llama','paid-sota',true,['databricks-meta-llama']],
  ['snowflake','Snowflake','Cortex AI','https://app.snowflake.com/','','proxy','llama4-scout','paid-sota',true,['llama4-scout']],
  ['replicate','Replicate','Model Cloud','https://replicate.com/account/api-tokens','','proxy','meta/meta-llama-3-70b','open-source',true,['meta/meta-llama-3-70b']],
  ['webhook','Custom Webhook','Any OpenAI REST API','https://developers.cloudflare.com/workers/','','webhook','gpt-4.1-mini','local',false,['gpt-4.1-mini','custom']]
].map(([id,name,sub,keyUrl,apiUrl,mode,model,tier,needsKey,altModels])=>({id,name,sub,keyUrl,apiUrl,mode,model,tier,needsKey,altModels:altModels||[model]}));

const TIER_LABELS={'free-nokey':'FREE · NO KEY','free-tier':'FREE TIER','open-source':'OPEN SOURCE','paid-sota':'PAID SOTA','local':'LOCAL / FREE'};
const AGENT_RECIPES=[
  {n:'Viral 9:16 Hook',cmd:'ratio 9:16; bg linear-gradient(135deg,#2a0e5a,#090412); add text "STOP SCROLLING"; font Anton; size 68; color #ffffff; glow 28; anim pop; add sfx whoosh'},
  {n:'Cinematic Grade',cmd:'lut cinema pro; contrast 114; vignette 38; fadein 0.4; fadeout 0.5'},
  {n:'Clean Podcast Title',cmd:'ratio 16:9; add text "EPISODE 01"; font Oswald; size 58; color #f8f5ff; pill on; fill rgba(20,10,36,0.82); audio studio voice 1; anim slide-up'},
  {n:'Neon Cyber Intro',cmd:'bg linear-gradient(135deg,#190533,#04020a); add text "NEXT LEVEL"; font Orbitron; size 56; color #d6bcff; glow 38; fx rgb split mid; anim glitch; add sfx laser'}
];

/* ====== COMMAND DICTIONARY (100% FREE + AGENT) ====== */
const CMD_DOCS=[
  ['add text "Hello"','Add text clip on top layer'],
  ['add shape star','Add vector shape (16 shapes)'],
  ['add sfx whoosh','Drop synthesized SFX on SFX track'],
  ['ratio 9:16','Switch ratio (9:16, 16:9, 1:1, 4:5, 21:9)'],
  ['bg #120624','Set canvas background color/gradient'],
  ['fps 60','Set FPS (24, 30, 60, 120)'],
  ['speed 1.5','Set playback speed (0.25–4)'],
  ['text "New Title"','Edit selected text'],
  ['font Oswald','Apply font from 104 fonts'],
  ['color #d6bcff','Set selected clip color'],
  ['size 52','Set text size'],
  ['move 0 -80','Move X Y offset from center'],
  ['scale 120','Scale % (10–300)'],
  ['rotate 15','Rotate degrees'],
  ['tiltx 20','3D Tilt X-Axis'],
  ['tilty -20','3D Tilt Y-Axis'],
  ['opacity 85','Opacity % (0–100)'],
  ['flip h / flip v','Flip horizontal / vertical'],
  ['blend screen','Blend mode (16 modes)'],
  ['crop 10 10 5 5','Crop Top Bottom Left Right %'],
  ['mask circle','Apply shape mask (10 masks)'],
  ['radius 24','Corner radius'],
  ['lut cinema','Apply LUT from 101 LUTs'],
  ['fx glow','Apply FX from 100 FX'],
  ['transition slide','Apply transition from 101 transitions'],
  ['audio warm','Apply audio preset from 100 presets'],
  ['anim pop','Apply animation (fade, pop, zoom, spin, etc)'],
  ['volume 80','Set clip volume %'],
  ['mute','Toggle mute'],
  ['split','Split clip at playhead'],
  ['delete left / delete right','Trim left / right of playhead'],
  ['delete','Delete selected clip'],
  ['duplicate','Duplicate selected clip'],
  ['seek 2.5','Jump playhead to seconds'],
  ['play / pause','Play or pause timeline'],
  ['undo / redo','Undo or redo last change'],
  ['weight 800','Text weight (300–900)'],
  ['align center','Text align (left, center, right)'],
  ['spacing 4','Letter spacing px'],
  ['shadow 20','Shadow blur px'],
  ['glow 25','Glow blur px'],
  ['stroke 3','Stroke width px'],
  ['pill on / pill off','Toggle text background pill'],
  ['fill #2b1452','Set shape/pill fill color'],
  ['bright 115','Brightness % (20–200)'],
  ['contrast 120','Contrast % (20–200)'],
  ['sat 140','Saturation % (0–250)'],
  ['hue 30','Hue rotate degrees'],
  ['blur 4','Blur px (0–20)'],
  ['vignette 40','Vignette % (0–100)'],
  ['trin fade / trout zoom','Set entry / exit transition'],
  ['trdur 0.6','Transition duration sec'],
  ['fadein 0.3 / fadeout 0.4','Audio fade in / out sec'],
  ['pan -20','Audio pan (-100 to 100)'],
  ['eq 2 0 4','Audio EQ Low Mid High'],
  ['keyframe','Add keyframe at playhead'],
  ['snap on / snap off','Toggle timeline snap'],
  ['zoom 140','Timeline zoom % (40–260)'],
  ['unit frames / unit sec','Timecode unit'],
  ['rename "Title"','Rename selected clip'],
  ['add track visual / audio / sfx','Add new timeline track'],
  ['export png / export json / export webm','Export frame, JSON, or WebM'],
  ['reset clip','Reset clip transforms/filters'],
  ['clear all','Remove all clips from timeline']
];
