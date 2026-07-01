const TelegramBot = require('node-telegram-bot-api');
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');

// Credentials from user
const TELEGRAM_BOT_TOKEN = '8946192502:AAHeyILypEAr_pGSzwkGEIfra3hiERkN1q4';
const SUPABASE_URL = 'https://wcvttiyhcawluhvfdfvn.supabase.co';
const SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_RlbRHyYTcb1nx2NHm9PiIg_UCiy9Pun';
const BUCKET_NAME = 'upsc-bpsc-notes';

// Initialize Supabase and Telegram Bot
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });

console.log('--- UPSC BPSC NOTES Telegram Bot is Online ---');

bot.on('document', async (msg) => {
    const chatId = msg.chat.id;
    const doc = msg.document;

    // 1. Filter for PDFs only
    if (doc.mime_type !== 'application/pdf') {
        return bot.sendMessage(chatId, '❌ Please send only PDF documents.');
    }

    try {
        bot.sendMessage(chatId, '⏳ Processing and uploading your PDF to the app...');

        // 2. Get file link from Telegram
        const file = await bot.getFile(doc.file_id);
        const downloadUrl = `https://api.telegram.org/file/bot${TELEGRAM_BOT_TOKEN}/${file.file_path}`;

        // 3. Download file buffer
        const response = await axios.get(downloadUrl, { responseType: 'arraybuffer' });
        const buffer = Buffer.from(response.data);

        // 4. Upload directly to Supabase Storage
        const fileName = `${Date.now()}_${doc.file_name || 'note.pdf'}`;
        const { data, error } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(fileName, buffer, {
                contentType: 'application/pdf',
                upsert: false
            });

        if (error) throw error;

        // 5. Success response
        bot.sendMessage(chatId, '✅ PDF successfully uploaded to the app!');
        console.log(`[SUCCESS] Uploaded: ${fileName}`);

    } catch (err) {
        console.error('[ERROR]', err.message);
        bot.sendMessage(chatId, `❌ Failed to upload PDF: ${err.message}`);
    }
});

// Error handling for polling
bot.on('polling_error', (error) => console.log('[POLLING ERROR]', error.code));
