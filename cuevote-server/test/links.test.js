// SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
// Copyright (c) 2026 Julian Zienert

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { addressIn, tikTokPostIn, tikTokShortLinkIn, youTubeVideoIn } = require('../links');

const ID = 'dQw4w9WgXcQ';

describe('links in a text', () => {
  it('finds the YouTube video in what its apps and pages hand over', () => {
    for (const text of [
      `https://youtu.be/${ID}?si=AbCdEfGhIjKlMnOp`,
      `https://www.youtube.com/watch?v=${ID}`,
      `https://www.youtube.com/watch?list=PL1234567890&v=${ID}&index=2`,
      `https://m.youtube.com/watch?v=${ID}&feature=share`,
      `https://music.youtube.com/watch?v=${ID}&si=AbCdEfGh`,
      `https://youtube.com/shorts/${ID}?feature=share`,
      `https://www.youtube.com/live/${ID}`,
      `https://www.youtube.com/embed/${ID}`,
      `Watch this: https://youtu.be/${ID} and tell me`,
      `A title\nhttps://youtu.be/${ID}`,
      `youtu.be/${ID}`,
    ]) assert.equal(youTubeVideoIn(text), ID, text);
  });

  it('finds none where there is none', () => {
    for (const text of [
      '', 'youtube', 'never gonna give you up', 'https://www.youtube.com/@somebody',
      'https://www.youtube.com/playlist?list=PL1234567890', 'https://www.tiktok.com/@somebody/video/7725553944243522846',
    ]) assert.equal(youTubeVideoIn(text), null, text);
  });

  it('takes an address out of its sentence', () => {
    const tiktok = 'https://www.tiktok.com/@somebody/video/7725553944243522846?is_from_webapp=1';
    for (const text of [tiktok, `Look: ${tiktok}`, `${tiktok}.`, `(${tiktok})`, `„${tiktok}“`, `${tiktok}\nsent from my phone`]) {
      assert.equal(addressIn(text), tiktok, text);
    }
    assert.equal(addressIn('HTTPS://EXAMPLE.COM/A'), 'HTTPS://EXAMPLE.COM/A');
  });

  it('takes a title for no address', () => {
    for (const text of ['', 'AC/DC', 'will.i.am', 'P.O.D. - Alive', 'http', 'Mr.Big/Wild World', 'What is https?']) {
      assert.equal(addressIn(text), null, text);
    }
  });
});

describe('TikTok links in a text', () => {
  const POST = '7725553944243522846';
  const SHORT = 'ZMBB31Q1H';

  it('finds the post, and the account where the link has it', () => {
    const post = (account, isPhoto = false) => ({ id: POST, account, isPhoto });
    for (const [text, expected] of [
      [`https://www.tiktok.com/@some.body_1/video/${POST}?is_from_webapp=1&sender_device=pc`, post('some.body_1')],
      [`https://www.tiktok.com/@somebody/video/${POST}`, post('somebody')],
      [`Look at this: https://www.tiktok.com/@somebody/video/${POST}.`, post('somebody')],
      [`tiktok.com/@somebody/video/${POST}`, post('somebody')],
      [`https://www.tiktok.com/@/video/${POST}?_r=1&_d=secret`, post(null)],
      [`https://m.tiktok.com/v/${POST}.html?u_code=0`, post(null)],
      [`https://t.tiktok.com/i18n/share/video/${POST}/?_d=x`, post(null)],
      [`https://www.tiktok.com/embed/v2/${POST}`, post(null)],
      [`https://www.tiktok.com/player/v1/${POST}?loop=1`, post(null)],
      [`https://www.tiktok.com/@somebody/photo/${POST}`, post('somebody', true)],
    ]) assert.deepEqual(tikTokPostIn(text), expected, text);
  });

  it('finds no post where there is none', () => {
    for (const text of [
      '', 'tiktok', 'https://www.tiktok.com/@somebody', 'https://www.tiktok.com/@somebody/live', 'https://www.tiktok.com/?_r=1',
      `https://vm.tiktok.com/${SHORT}/`, `https://www.nottiktok.com/@somebody/video/${POST}`, `https://youtu.be/${ID}`,
      `https://www.tiktok.com/@somebody/video/${POST}99999`,
    ]) assert.equal(tikTokPostIn(text), null, text);
  });

  it('finds the short link that the app shares', () => {
    for (const [text, expected] of [
      [`https://vm.tiktok.com/${SHORT}/`, `https://vm.tiktok.com/${SHORT}/`],
      [`Schau dir das an: https://vm.tiktok.com/${SHORT}/ Dieser Beitrag`, `https://vm.tiktok.com/${SHORT}/`],
      [`HTTPS://VT.TIKTOK.COM/${SHORT}`, `https://vt.tiktok.com/${SHORT}/`],
      [`https://www.tiktok.com/t/${SHORT}/`, `https://www.tiktok.com/t/${SHORT}/`],
      [`https://lite.tiktok.com/t/${SHORT}/`, `https://www.tiktok.com/t/${SHORT}/`],
    ]) assert.equal(tikTokShortLinkIn(text), expected, text);
    for (const text of ['', 'https://vm.tiktok.com/', 'https://www.tiktok.com/@somebody', `https://vm.tiktok.com.example.org/${SHORT}`]) {
      assert.equal(tikTokShortLinkIn(text), null, text);
    }
  });
});
