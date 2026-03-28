require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { TwitterApi } = require('twitter-api-v2');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function getClient() {
  const { TWITTER_API_KEY, TWITTER_API_SECRET, TWITTER_ACCESS_TOKEN, TWITTER_ACCESS_TOKEN_SECRET } = process.env;
  if (!TWITTER_API_KEY || !TWITTER_API_SECRET || !TWITTER_ACCESS_TOKEN || !TWITTER_ACCESS_TOKEN_SECRET) {
    return null;
  }
  return new TwitterApi({
    appKey: TWITTER_API_KEY,
    appSecret: TWITTER_API_SECRET,
    accessToken: TWITTER_ACCESS_TOKEN,
    accessSecret: TWITTER_ACCESS_TOKEN_SECRET,
  });
}

// API 接続確認
app.get('/api/status', async (req, res) => {
  const client = getClient();
  if (!client) {
    return res.json({ ok: false, message: '.env ファイルに API 認証情報が設定されていません' });
  }
  try {
    const me = await client.v2.me();
    res.json({ ok: true, username: me.data.username, name: me.data.name });
  } catch (err) {
    res.status(401).json({ ok: false, message: 'API 認証に失敗しました: ' + err.message });
  }
});

// ツイート投稿
app.post('/api/tweet', async (req, res) => {
  const { text, mediaIds } = req.body;

  if (!text || text.trim() === '') {
    return res.status(400).json({ ok: false, message: 'ツイートテキストを入力してください' });
  }
  if (text.length > 280) {
    return res.status(400).json({ ok: false, message: 'ツイートは280文字以内にしてください' });
  }

  const client = getClient();
  if (!client) {
    return res.status(500).json({ ok: false, message: '.env ファイルに API 認証情報が設定されていません' });
  }

  try {
    const payload = { text: text.trim() };
    if (mediaIds && mediaIds.length > 0) {
      payload.media = { media_ids: mediaIds };
    }
    const tweet = await client.v2.tweet(payload);
    res.json({
      ok: true,
      id: tweet.data.id,
      text: tweet.data.text,
      url: `https://x.com/i/web/status/${tweet.data.id}`,
    });
  } catch (err) {
    res.status(500).json({ ok: false, message: '投稿に失敗しました: ' + err.message });
  }
});

// 投稿履歴取得 (自分のタイムライン最新10件)
app.get('/api/timeline', async (req, res) => {
  const client = getClient();
  if (!client) {
    return res.status(500).json({ ok: false, message: 'API 認証情報が設定されていません' });
  }
  try {
    const me = await client.v2.me();
    const timeline = await client.v2.userTimeline(me.data.id, {
      max_results: 10,
      'tweet.fields': ['created_at', 'public_metrics'],
    });
    res.json({ ok: true, tweets: timeline.data.data || [] });
  } catch (err) {
    res.status(500).json({ ok: false, message: '取得に失敗しました: ' + err.message });
  }
});

app.listen(PORT, () => {
  console.log(`SNS自動投稿ツール起動中: http://localhost:${PORT}`);
});
