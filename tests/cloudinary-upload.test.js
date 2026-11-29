const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','cloudinary-upload.js'),'utf8');
const image={type:'image/gif',size:120,name:'test.gif'};

function fixture(respond){
  const requests=[];
  let timeout,cleared=false;
  class TestFormData {
    constructor(){this.entries=[];}
    append(...args){this.entries.push(args);}
  }
  class TestAbortController {
    constructor(){this.signal={aborted:false};}
    abort(){this.signal.aborted=true;}
  }
  const window={};
  vm.runInNewContext(source,{window,FormData:TestFormData,AbortController:TestAbortController,
    fetch(url,options){requests.push({url,options});return respond(options,()=>timeout());},
    setTimeout(callback,delay){assert.equal(delay,45000);timeout=callback;return 1;},
    clearTimeout(id){assert.equal(id,1);cleared=true;}});
  return {api:window.CloudinaryAssets,requests,isCleared:()=>cleared};
}
const response=(status,body,statusText='')=>({ok:status>=200&&status<300,status,statusText,json:async()=>body});

test('successful upload keeps the configured preset, existing delivery URLs, and one request',async()=>{
  const f=fixture(async()=>response(200,{secure_url:'https://res.cloudinary.com/demo/image/upload/v1/item.gif'}));
  assert.equal(await f.api.uploadImage(image),'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_1600,h_1600/v1/item.gif');
  assert.equal(f.requests.length,1);
  assert.equal(f.requests[0].options.method,'POST');
  assert.equal(f.requests[0].options.body.entries[0][1],image);
  assert.equal(f.requests[0].options.body.entries[1][1],f.api.uploadPreset);
  assert.equal(f.isCleared(),true);
});
test('HTTP rejected upload preserves the service error and status instead of retrying',async()=>{
  const f=fixture(async()=>response(401,{error:{message:'Upload preset not found'}},'Unauthorized'));
  await assert.rejects(f.api.uploadImage(image),error=>{
    assert.equal(error.code,'cloudinary-response');
    assert.equal(error.status,401);
    assert.match(f.api.describeError(error),/HTTP 401: Upload preset not found/);
    return true;
  });
  assert.equal(f.requests.length,1);
  assert.equal(f.isCleared(),true);
});
test('an HTTP error without JSON still reports the received status',async()=>{
  const f=fixture(async()=>({ok:false,status:502,statusText:'Bad Gateway',json:async()=>{throw new Error('Invalid JSON');}}));
  await assert.rejects(f.api.uploadImage(image),error=>{
    assert.equal(error.status,502);
    assert.match(f.api.describeError(error),/HTTP 502: Bad Gateway/);
    return true;
  });
});
test('network errors and timeouts are distinct from service responses',async()=>{
  const network=fixture(async()=>{throw new TypeError('Failed to fetch');});
  await assert.rejects(network.api.uploadImage(image),error=>{
    assert.equal(error.code,'cloudinary-network');
    assert.match(network.api.describeError(error,'zh'),/未收到 HTTP 响应/);
    return true;
  });
  const timed=fixture(async(options,trigger)=>{trigger();assert.equal(options.signal.aborted,true);throw new Error('aborted');});
  await assert.rejects(timed.api.uploadImage(image),error=>{
    assert.equal(error.code,'cloudinary-timeout');
    assert.match(timed.api.describeError(error,'zh'),/上传超时/);
    return true;
  });
  assert.equal(network.requests.length,1);
  assert.equal(timed.requests.length,1);
  assert.equal(timed.isCleared(),true);
});
test('invalid local selections never make an upload request',async()=>{
  const f=fixture(async()=>{throw new Error('must not upload');});
  await assert.rejects(f.api.uploadImage({type:'text/plain',size:1}),/Please select an image/);
  await assert.rejects(f.api.uploadImage({...image,size:26*1024*1024}),/smaller than 25 MB/);
  assert.equal(f.requests.length,0);
});
