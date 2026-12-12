'use strict';
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { Module, Controller, Get, Post, Body, HttpCode, HttpException } = require('@nestjs/common');
const { resolve } = require('node:path');
const { existsSync } = require('node:fs');
const { createGateway, ServiceError } = require('./gateway.cjs');
const mode=process.env.WEGAME_MODE || 'mock';
const snapshot=mode==='snapshot'?require('./snapshot.cjs').loadSnapshot(resolve(__dirname,'../data/matches.json')):undefined;
const gateway=createGateway({mode,snapshot,authorized:process.env.WEGAME_AUTHORIZED==='true',cookie:process.env.WEGAME_COOKIE||''});
const port=Number(process.env.PORT || 18765);
const host=process.env.HOST || '127.0.0.1';
if(!Number.isInteger(port)||port<1||port>65535) throw Error('PORT invalid');
if(mode==='live'&&host!=='127.0.0.1') throw Error('Live prototype must bind to 127.0.0.1');
if(mode==='snapshot'&&host!=='127.0.0.1'&&process.env.ALLOW_LAN_SNAPSHOT!=='true') throw Error('共享文件战绩需明确设置 ALLOW_LAN_SNAPSHOT=true');
async function execute(fn){
  try{return await fn();}catch(e){
    if(e instanceof ServiceError) throw new HttpException({code:e.code,message:e.message},e.status);
    throw new HttpException({code:'INTERNAL',message:'服务器内部错误'},500);
  }
}
class ApiController {
  status(){return gateway.status();}
  search(body){return execute(()=>gateway.search(body?.nickname));}
  matches(body){return execute(()=>gateway.matches(body?.handle,body?.count,body?.offset));}
}
Controller('api')(ApiController);
const proto=ApiController.prototype;
Get('status')(proto,'status',Object.getOwnPropertyDescriptor(proto,'status'));
for(const method of ['search','matches']){
  const desc=Object.getOwnPropertyDescriptor(proto,method);
  Post(method)(proto,method,desc); HttpCode(200)(proto,method,desc); Body()(proto,method,0);
}
class AppModule {}
Module({controllers:[ApiController]})(AppModule);
async function bootstrap(){
  const app=await NestFactory.create(AppModule,{logger:['log','warn','error']});
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  app.use((req,res,next)=>{
    const authority=req.headers.host||''; const origin=req.headers.origin;
    res.setHeader('X-Content-Type-Options','nosniff');
    if(mode==='live'&&!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(authority)) return res.status(403).json({code:'HOST',message:'真实接口测试仅限本机'});
    if(/^\/api(?:\/|$)/i.test(req.path)){
      res.setHeader('Cache-Control','no-store');
      if(origin&&origin!=='http://'+authority&&origin!=='https://'+authority) return res.status(403).json({code:'ORIGIN',message:'禁止跨站请求'});
      if(req.method==='POST'&&!req.is('application/json')) return res.status(415).json({code:'CONTENT_TYPE',message:'仅接受 JSON 请求'});
    }
    next();
  });
  const web=resolve(__dirname,'../dist');
  if(existsSync(resolve(web,'index.html'))) app.useStaticAssets(web);
  await app.listen(port,host);
  console.log('Web: http://'+host+':'+port+' | mode='+mode+' | ready='+gateway.status().ready);
}
bootstrap().catch(()=>{console.error('启动失败，请检查端口、环境变量和依赖安装。');process.exitCode=1;});
