import test from "node:test";
import assert from "node:assert/strict";
import { fullSize } from "../lib/media.js";

test("fullSize asks site builders for the full image", () => {
  assert.equal(fullSize("https://static.wixstatic.com/media/94e009_77e3~mv2.png/v1/fill/w_63,h_55,al_c/x.png"), "https://static.wixstatic.com/media/94e009_77e3~mv2.png");
  assert.equal(fullSize("//img1.wsimg.com/isteam/ip/abc/Fish.jpg/:/cr=t:0%25/rs=h:500,cg:true"), "https://img1.wsimg.com/isteam/ip/abc/Fish.jpg/:/rs=w:1200");
  assert.equal(fullSize("https://images.squarespace-cdn.com/a/b.jpg?format=300w"), "https://images.squarespace-cdn.com/a/b.jpg?format=1500w");
  assert.equal(fullSize("https://outsiderbbq.com/images/tray-wide.jpg"), "https://outsiderbbq.com/images/tray-wide.jpg");
});

test("imgTags finds CSS background images", async () => {
  const { imgTags } = await import("../lib/media.js");
  const tags = imgTags(`<div style='background-image: url("/uploads/bg/1.jpg") !important'></div>`, "https://x.com/");
  assert.equal(tags[0].src, "https://x.com/uploads/bg/1.jpg");
});

test("imgTags keeps Wix srcset URLs that contain commas", async () => {
  const { imgTags } = await import("../lib/media.js");
  const u = "https://static.wixstatic.com/media/a~mv2.png/v1/fill/w_10,h_10,al_c/x.png";
  assert.equal(imgTags(`<img srcset="${u} 1x, ${u.replace("w_10", "w_20")} 2x" src="${u}">`, "https://x.com/")[0].src, u.replace("w_10", "w_20"));
});
