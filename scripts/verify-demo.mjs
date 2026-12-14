import { chromium } from '@playwright/test';

const url=process.argv[2] || 'http://127.0.0.1:5173/demo/index.html';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  if(response?.status()!==200)throw Error(`Watch page returned ${response?.status()}`);
  await page.waitForFunction(()=>{const v=document.querySelector('video');return v&&v.readyState>=1;},{},{timeout:60000});
  const metadata=await page.locator('video').evaluate(async video=>{
    video.muted=true;
    await video.play();
    const started=performance.now();
    while(video.currentTime===0 && performance.now()-started<15000){await new Promise(resolve=>setTimeout(resolve,250));}
    const result={duration:video.duration,width:video.videoWidth,height:video.videoHeight,playing:video.currentTime>0,controls:video.controls};
    video.pause();return result;
  });
  console.log('Video metadata:',metadata);
  if(!metadata.playing||!metadata.controls||metadata.duration<90)throw Error('Video playback verification failed');
  await page.setViewportSize({width:390,height:844});
  if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))throw Error('Mobile page overflows');
  console.log('Watch page and mobile layout passed. Video:',metadata);
} finally {
  await browser.close();
}
