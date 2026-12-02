const fs = require('fs');
const path = require('path');

const srcDir = path.join(process.cwd(), 'src', 'assets', 'images');
const pubImgDir = path.join(process.cwd(), 'public', 'images');
const pubAssetsImgDir = path.join(process.cwd(), 'public', 'assets', 'images');

if (!fs.existsSync(pubImgDir)) {
  fs.mkdirSync(pubImgDir, { recursive: true });
}

// Sync any new images from src/assets/images into public/images (single source of truth)
if (fs.existsSync(srcDir)) {
  const files = fs.readdirSync(srcDir);
  let copied = 0;
  for (const file of files) {
    const srcPath = path.join(srcDir, file);
    const destPath = path.join(pubImgDir, file);
    if (fs.statSync(srcPath).isFile() && !fs.existsSync(destPath)) {
      fs.copyFileSync(srcPath, destPath);
      copied++;
    }
  }
  if (copied > 0) console.log(`[Prepare Images] Copied ${copied} new images from src/assets/images to public/images`);
}

// Sync any legacy images from public/assets/images into public/images
if (fs.existsSync(pubAssetsImgDir)) {
  const files = fs.readdirSync(pubAssetsImgDir);
  let count = 0;
  for (const file of files) {
    const srcPath = path.join(pubAssetsImgDir, file);
    const dest = path.join(pubImgDir, file);
    if (fs.statSync(srcPath).isFile() && !fs.existsSync(dest)) {
      fs.copyFileSync(srcPath, dest);
      count++;
    }
  }
  if (count > 0) console.log(`[Prepare Images] Mirrored ${count} images from public/assets/images to public/images`);
}

// Automatically update siteContent.json lastUpdated to today's date in JST
try {
  const siteContentPath = path.join(process.cwd(), 'data', 'siteContent.json');
  if (fs.existsSync(siteContentPath)) {
    const siteContent = JSON.parse(fs.readFileSync(siteContentPath, 'utf-8'));
    const now = new Date();
    // UTC+9 (JST)
    const jstOffset = 9 * 60;
    const jstDate = new Date(now.getTime() + (jstOffset + now.getTimezoneOffset()) * 60000);
    const year = jstDate.getFullYear();
    const month = jstDate.getMonth() + 1;
    const day = jstDate.getDate();
    const formattedDate = `${year}年${month}月${day}日`;
    
    if (siteContent.lastUpdated !== formattedDate) {
      siteContent.lastUpdated = formattedDate;
      fs.writeFileSync(siteContentPath, JSON.stringify(siteContent, null, 2), 'utf-8');
      console.log(`[Update Lastmod] Updated siteContent.json lastUpdated to ${formattedDate}`);
    }
  }
} catch (err) {
  console.warn('[Update Lastmod] Failed to update siteContent.json lastUpdated:', err);
}
