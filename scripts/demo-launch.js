import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const port=Number(process.env.PORT||3000);
const address=`http://127.0.0.1:${port}`;
const demoEnv={...process.env,DEMO_MODE:'1',TRANSLATE_AUTO_START:'0',MYSQL_URL:'',REPORT_STANDALONE:'0'};
for(const name of ['SS','NPAUTOD','AUTOPORTAAL','AUTOPLIUS','AUTOKE']){
  demoEnv[`${name}_PUBLIC`]='1';
  demoEnv[`${name}_FEED_FILE`]='';
  demoEnv[`${name}_FEED_URL`]='';
}

// Set these here as well, so "npm run demo" behaves like the Windows launcher.
const child=spawn(process.execPath,['scripts/start.js'],{
  cwd:root,
  env:demoEnv,
  stdio:'inherit'
});
let exited=false;
child.on('exit',code=>{exited=true;process.exitCode=code||0;});

async function waitForServer(){
  for(let attempt=0;attempt<60;attempt++){
    if(exited)throw Error('The server exited during startup.');
    try{
      const response=await fetch(`${address}/api/config`,{signal:AbortSignal.timeout(1000)});
      if(response.ok)return;
    }catch{}
    await delay(250);
  }
  throw Error('The server did not start in time. Is the port already in use?');
}

try{
  await waitForServer();
  const response=await fetch(`${address}/api/listings`,{signal:AbortSignal.timeout(10000)});
  const data=await response.json();
  console.log(`Catalog ready: ${data.items.length} saved real listings.`);
  console.log(`Open ${address} if the browser did not open automatically.`);
  if(process.env.DEMO_NO_BROWSER!=='1'){
    const command=process.platform==='win32'?'cmd':process.platform==='darwin'?'open':'xdg-open';
    const args=process.platform==='win32'?['/c','start','',address]:[address];
    const browser=spawn(command,args,{stdio:'ignore',windowsHide:true});
    browser.on('error',()=>{});
    browser.unref();
  }
}catch(error){
  console.error(error.message);
  child.kill();
  process.exitCode=1;
}

for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{
  child.kill(signal);
});
