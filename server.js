const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const axios = require('axios');
const FormData = require('form-data');
const dotenv = require('dotenv');

dotenv.config();

/**
 * PRODUCTION-GRADE BACKEND FOR "UPSC BPSC NOTES (OFFICIAL)"
 * Integrated with Supabase Storage & Telegram PDF Ingestion
 */

const SUPABASE_URL = "https://wcvttiyhcawluhvfdfvn.supabase.co";
const SUPABASE_SERVICE_ROLE_KEY = "sb_secret_KPxK9AGC-gpw8QW5crFLjQ_zKtJxwoS";
const BUCKET_NAME = "upsc-bpsc-notes";
const TELEGRAM_BOT_TOKEN = "8946192502:AAHeyILypEAr_pGSzwkGEIfra3hiERkN1q4";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Telegram Webhook to receive PDFs
app.post('/api/telegram/webhook', async (req, res) => {
    try {
        const { channel_post } = req.body;
        if (!channel_post || !channel_post.document) {
            return res.sendStatus(200);
        }

        const doc = channel_post.document;
        if (doc.mime_type !== 'application/pdf') {
            console.log(`[TELEGRAM] Ignored non-PDF file: ${doc.file_name}`);
            return res.sendStatus(200);
        }

        console.log(`[TELEGRAM] Ingesting PDF: ${doc.file_name}`);

        // 1. Get file path from Telegram
        const fileResponse = await axios.get(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getFile?file_id=${doc.file_id}`);
        const filePath = fileResponse.data.result.file_path;

        // 2. Download file buffer
        const downloadUrl = `https://api.telegram.org/file/bot${TELEGRAM_BOT_TOKEN}/${filePath}`;
        const pdfBuffer = await axios.get(downloadUrl, { responseType: 'arraybuffer' });

        // 3. Upload directly to Supabase Storage
        const fileName = `${Date.now()}_${doc.file_name || 'telegram_upload.pdf'}`;
        const { data, error } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(fileName, pdfBuffer.data, {
                contentType: 'application/pdf',
                upsert: false
            });

        if (error) {
            console.error('[SUPABASE ERROR]', error.message);
            return res.status(500).json({ error: error.message });
        }

        const { data: { publicUrl } } = supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName);

        console.log(`[SUCCESS] PDF Uploaded to Supabase: ${publicUrl}`);
        res.status(200).json({ success: true, url: publicUrl });

    } catch (err) {
        console.error('[SERVER ERROR]', err.message);
        res.sendStatus(500);
    }
});

app.get('/', (req, res) => {
    res.send('UPSC BPSC Production Engine (Supabase Storage Enabled) is Online.');
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`UPSC BPSC Production Engine online on port ${PORT}`);
    console.log(`Supabase URL: ${SUPABASE_URL}`);
    console.log(`Target Bucket: ${BUCKET_NAME}`);
});
