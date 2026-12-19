const bases=[['Account',9000,'account'],['Auth',9001,'auth'],['Transaction',9002,'transaction']];
(async()=>{
 for(const [name,port,prefix] of bases){
  let ready=false;
  for(let i=0;i<120;i++){
   try{const response=await fetch(`http://127.0.0.1:${port}/api/${prefix}/health`,{signal:AbortSignal.timeout(2000)});if(response.ok){ready=true;break;}}catch{}
   await new Promise(resolve=>setTimeout(resolve,2000));
  }
  if(!ready)throw Error(`${name}: readiness timeout`);
  console.log(`${name}: ready`);
 }
})().catch(error=>{console.error(error.message);process.exitCode=1;});
