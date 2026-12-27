const express = require("express");
const app = express();

const TOKEN = process.env.BOT_TOKEN;
const API = `https://api.telegram.org/bot${TOKEN}`;

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

app.get("/", (req, res) => {
  res.send("Video Unlock Bot is Running!");
});

async function telegram(method, data = {}) {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  return response.json();
}

async function database(table, query = "") {
  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${table}?${query}`,
    {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      }
    }
  );

  if (!response.ok) {
    throw new Error(`Database error: ${response.status}`);
  }

  return response.json();
}

async function showCategories(chatId) {
  const categories = await database(
    "video_categories",
    "select=id,name&order=id.asc"
  );

  if (!categories.length) {
    await telegram("sendMessage", {
      chat_id: chatId,
      text: "এখনো কোনো ভিডিও ক্যাটাগরি যোগ করা হয়নি।"
    });
    return;
  }

  const keyboard = categories.map(category => [{
    text: category.name,
    callback_data: `cat:${category.id}`
  }]);

  await telegram("sendMessage", {
    chat_id: chatId,
    text: "আপনার পছন্দের ক্যাটাগরি নির্বাচন করুন:",
    reply_markup: { inline_keyboard: keyboard }
  });
}

async function showVideos(chatId, categoryId) {
  const videos = await database(
    "videos",
    `select=id,title,telegram_link&category_id=eq.${categoryId}&order=id.asc`
  );

  if (!videos.length) {
    await telegram("sendMessage", {
      chat_id: chatId,
      text: "এই ক্যাটাগরিতে এখনো ভিডিও যোগ করা হয়নি।"
    });
    return;
  }

  const keyboard = videos.map(video => [{
    text: video.title,
    url: video.telegram_link
  }]);

  keyboard.push([{
    text: "⬅️ সব ক্যাটাগরি",
    callback_data: "home"
  }]);

  await telegram("sendMessage", {
    chat_id: chatId,
    text: "ভিডিও নির্বাচন করুন:",
    reply_markup: { inline_keyboard: keyboard }
  });
}

let offset = 0;

if (!TOKEN || !SUPABASE_URL || !SUPABASE_KEY) {
  console.log("Missing variables:", {
    BOT_TOKEN: !!TOKEN,
    SUPABASE_URL: !!SUPABASE_URL,
    SUPABASE_KEY: !!SUPABASE_KEY
  });
  return;
}await telegram("deleteWebhook", { drop_pending_updates: false });

  while (true) {
    try {
      const result = await telegram("getUpdates", {
        offset,
        timeout: 30,
        allowed_updates: ["message", "callback_query"]
      });

      if (!result.ok) {
        console.log("Telegram error:", result.description);
        await new Promise(r => setTimeout(r, 3000));
        continue;
      }

      for (const update of result.result) {
        offset = update.update_id + 1;

        if (update.message?.text === "/start") {
          await showCategories(update.message.chat.id);
        }

        if (update.callback_query) {
          const query = update.callback_query;
          const chatId = query.message.chat.id;

          await telegram("answerCallbackQuery", {
            callback_query_id: query.id
          });

          if (query.data === "home") {
            await showCategories(chatId);
          } else if (query.data.startsWith("cat:")) {
            const categoryId = query.data.split(":")[1];
            await showVideos(chatId, categoryId);
          }
        }
      }
    } catch (error) {
      console.log("Bot error:", error.message);
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  startBot();
});
