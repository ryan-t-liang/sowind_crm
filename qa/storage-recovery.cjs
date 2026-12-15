const { chromium } = require('../frontend/node_modules/playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const base = (process.env.PROTOTYPE_BASE_URL || 'http://127.0.0.1:4181').replace(/\/$/,'');

(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    for (const [brand,route] of [['GP','girard-perregaux'],['UN','ulysse-nardin']]) {
      const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:3});
      await page.goto(`${base}/mockup/${route}/index.html#/apply`,{waitUntil:'networkidle'});
      const before = await page.evaluate(() => {
        const key='sowind.aftersales.v8';
        const canvas=document.createElement('canvas');canvas.width=1400;canvas.height=1400;
        const context=canvas.getContext('2d'),pixels=context.createImageData(1400,1400);
        let seed=7;for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;pixels.data[i]=seed&255;pixels.data[i+1]=(seed>>>8)&255;pixels.data[i+2]=(seed>>>16)&255;pixels.data[i+3]=255;}
        context.putImageData(pixels,0,0);
        const large=canvas.toDataURL('image/jpeg',.93);
        const saved=JSON.parse(localStorage.getItem(key));
        saved.tickets[0].timepiecePhoto={id:'old-large',name:'旧照片.jpg',dataUrl:large};
        localStorage.setItem(key,JSON.stringify(saved));
        const original=localStorage.getItem(key).length;
        const originalSetItem=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){if(k===key&&v.length>original+1000)throw new DOMException('quota','QuotaExceededError');return originalSetItem.call(this,k,v);};
        return {original,large:large.length};
      });
      assert(before.large>240000,'legacy photo must exceed the new image budget');
      await page.getByRole('combobox',{name:'称谓*'}).click();
      await page.getByRole('option',{name:'女士'}).click();
      await page.getByRole('textbox',{name:'姓氏*'}).fill('周');
      await page.getByRole('textbox',{name:'名字*'}).fill('测试');
      await page.getByRole('textbox',{name:'手机号*'}).fill('13800138001');
      await page.getByRole('textbox',{name:'作品型号*'}).fill('测试型号');
      await page.getByRole('textbox',{name:'作品编号*'}).fill('测试编号');
      await page.getByLabel('上传作品照片').setInputFiles(path.resolve(__dirname,'../frontend/public/figma/current/gp-product.png'));
      await page.locator('.application-photo img').first().waitFor();
      assert.equal(await page.getByRole('textbox',{name:'保修卡号',exact:true}).inputValue(),'');
      assert.equal(await page.getByLabel('到期日期').inputValue(),'');
      await page.getByRole('combobox',{name:'选择售后原因*'}).click();
      await page.getByRole('option',{name:'全面保养服务'}).click();
      await page.getByRole('textbox',{name:'专属服务套件寄送地址*'}).fill('上海市测试地址');
      await page.getByRole('textbox',{name:'作品寄回地址*'}).fill('上海市测试地址');
      await page.getByRole('button',{name:'隐私政策与服务条款'}).click();
      await page.getByRole('button',{name:'同意并返回'}).click();
      await page.getByRole('button',{name:'提交',exact:true}).click();
      await page.getByRole('heading',{name:'售后申请提交成功'}).waitFor();
      const result=await page.evaluate(() => {
        const saved=JSON.parse(localStorage.getItem('sowind.aftersales.v8'));
        return {count:saved.tickets.length,old:saved.tickets.find(item=>item.timepiecePhoto?.id==='old-large')?.timepiecePhoto?.dataUrl?.length,newTicket:saved.tickets.find(item=>item.customer==='周测试 女士')};
      });
      assert(result.count>=3);
      assert(result.old<=240000&&result.old<before.large,'legacy photo should be compacted to the new budget without losing the ticket');
      assert.equal(result.newTicket.warrantyCardNumber,'');
      assert.equal(result.newTicket.warrantyExpiry,'');
      assert.equal(result.newTicket.warrantyCardFrontPhoto,null);
      assert.equal(result.newTicket.warrantyCardBackPhoto,null);
      await page.close();
    }
    console.log('PASS: GP/UN mobile optional warranty fields and quota recovery preserve old photos and save new tickets');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
