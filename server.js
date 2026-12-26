const express = require("express");
const app = express();

const TOKEN = process.env.BOT_TOKEN;
const API = `https://api.telegram.org/bot${TOKEN}`;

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

let offset = 0;

async function startBot() {
  if (!TOKEN) {
    console.log("BOT_TOKEN is missing");
    return;
  }

  while (true) {
    try {
      const result = await telegram("getUpdates", {
        offset,
        timeout: 30,
        allowed_updates: ["message", "callback_query"]
      });

      if (!result.ok) {
        await new Promise(r => setTimeout(r, 3000));
        continue;
      }

      for (const update of result.result) {
        offset = update.update_id + 1;

        if (update.message?.text === "/start") {
          await telegram("sendMessage", {
            chat_id: update.message.chat.id,
            text: "আপনার পছন্দের ভিডিও দেখুন",
            reply_markup: {
              inline_keyboard: [[
                {
                  text: "ভিডিও দেখুন",
                  url: "https://t.me/Raj24link"
                }
              ]]
            }
          });
        }

        if (update.callback_query) {
          await telegram("answerCallbackQuery", {
            callback_query_id: update.callback_query.id,
            text: "চ্যানেলে গিয়ে ভিডিও দেখুন"
          });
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
