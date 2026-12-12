import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'PORT');
  const port=process.env.PORT||env.PORT||'18765';
  return {plugins:[vue()],server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/data/matches.json']},port:5173,strictPort:true,proxy:{'/api':{target:'http://127.0.0.1:'+port,changeOrigin:false}}}};
});
