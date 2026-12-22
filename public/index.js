/**
 * Serveur Replit Node.js / Express pour La Pépite Givrée
 * VERSION DÉFINITIVE : Redirection standard window.location.href vers lapepitegivre:// interceptée par le WebView.
 */

const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.set('strict routing', false);

const PORT = process.env.PORT || 3000;

const DATA_FILE = path.join(__dirname, 'notifications.json');
const HISTORY_FILE = path.join(__dirname, 'notifications_history.json');
const PEPITE_FILE = path.join(__dirname, 'daily_pepite.json');
const LAUNCHES_FILE = path.join(__dirname, 'secret_launches.json');
const SUPPORT_FILE = path.join(__dirname, 'support_messages.json');
const REVIEWS_FILE = path.join(__dirname, 'reviews_suggestions.json');
const SETTINGS_FILE = path.join(__dirname, 'app_settings.json');
const STC_FILE = path.join(__dirname, 'stc.json');
const LIVE_FILE = path.join(__dirname, 'live_status.json');
const ADMIN_ABUSE_FILE = path.join(__dirname, 'admin_abuse_config.json');
const FLASH_MESSAGE_FILE = path.join(__dirname, 'flash_message.json');
const ANALYTICS_FILE = path.join(__dirname, 'user_analytics.json');
const PAYMENTS_FILE = path.join(__dirname, 'payment_stats.json');
const BANS_FILE = path.join(__dirname, 'banned_users.json');
const GIFTCARDS_FILE = path.join(__dirname, 'gift_cards.json');
const GIFTCARDS_HISTORY_FILE = path.join(__dirname, 'gift_cards_history.json');
const MERCHANT_AUTH_FILE = path.join(__dirname, 'merchant_auth.json');

const SECRET_KEY = 'lpdev69';
const GITHUB_APK_URL = 'https://github.com/skycatgamingespore74-hub/lapepitegivree/releases/download/app/LaPepiteGivree.apk';

// SHOPIFY CREDENTIALS (La Pépite Givrée - Réductions API)
const SHOPIFY_SHOP = "ypiyfv-kz.myshopify.com";
const SHOPIFY_CLIENT_ID = "7fefe4ab225938b19dd05b4c1512d5c1";
const SHOPIFY_CLIENT_SECRET = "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";

let shopifyAccessToken = null;
let shopifyTokenExpiresAt = 0;

const serverLogs = [];

function addLog(msg) {
    const timeStr = new Date().toISOString();
    const entry = `[${timeStr}] ${msg}`;
    console.log(entry);
    serverLogs.unshift(entry);
    if (serverLogs.length > 300) serverLogs.pop();
}

function readJson(file, defaultVal) {
    if (fs.existsSync(file)) {
        try {
            const data = JSON.parse(fs.readFileSync(file, 'utf8'));
            return data;
        } catch (e) {
            addLog(`[ FS ERROR ] Erreur lecture ${file}: ${e.message}`);
        }
    }
    return defaultVal;
}

function writeJson(file, data) {
    try {
        fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
        addLog(`[ FS ERROR ] Erreur écriture ${file}: ${e.message}`);
    }
}

function getLatestNotification() {
    return readJson(DATA_FILE, {
        id: 1716000000,
        title: "Bienvenue sur La Pépite Givrée !",
        message: "Découvrez nos nouvelles créations glacées !",
        url: "https://lapepitegivree.fr/",
        timestamp: Math.floor(Date.now() / 1000)
    });
}

function pushToHistory(notif) {
    let history = readJson(HISTORY_FILE, []);
    history.unshift(notif);
    if (history.length > 25) history = history.slice(0, 25);
    writeJson(HISTORY_FILE, history);
}

function normalizeGiftCardCode(code) {
    if (!code || typeof code !== 'string') return '';
    return code.trim().toUpperCase();
}

function validateGiftCardFormat(code) {
    const clean = normalizeGiftCardCode(code);
    const regex = /^[A-Z]{2}-\d{3}-[A-Z]{2}$/;
    return regex.test(clean);
}

function pushGiftCardHistory(cardCode, action, status, details) {
    let history = readJson(GIFTCARDS_HISTORY_FILE, []);
    history.unshift({
        id: Date.now(),
        code: normalizeGiftCardCode(cardCode),
        action: action,
        status: status,
        details: details,
        timestamp: Date.now()
    });
    if (history.length > 200) history = history.slice(0, 200);
    writeJson(GIFTCARDS_HISTORY_FILE, history);
}

function isUserBanned(userId, androidId, clientIp) {
    let bans = readJson(BANS_FILE, []);
    const now = Date.now();
    let isBanned = false;
    let banReason = "";
    let banType = "permanent";

    const cleanClientIp = clientIp ? clientIp.split(',')[0].trim() : '';
    const cleanUserId = userId ? userId.trim().toUpperCase() : '';
    const cleanAndroidId = androidId ? androidId.trim() : '';

    bans = bans.filter(b => {
        if (b.expiresAt && b.expiresAt > 0 && now > b.expiresAt) {
            return false;
        }

        const bUserId = b.userId ? b.userId.trim().toUpperCase() : '';
        const bAndroidId = b.androidId ? b.androidId.trim() : '';
        const bIp = b.ip ? b.ip.trim() : '';

        const matchUserId = cleanUserId && bUserId && (cleanUserId === bUserId || cleanUserId.includes(bUserId) || bUserId.includes(cleanUserId));
        const matchAndroidId = cleanAndroidId && bAndroidId && cleanAndroidId === bAndroidId;
        const matchIp = cleanClientIp && bIp && (cleanClientIp === bIp || cleanClientIp.includes(bIp));

        if (matchUserId || matchAndroidId || matchIp) {
            isBanned = true;
            banType = b.type || 'permanent';
            banReason = b.reason || (b.type === 'permanent' ? 'Banni définitivement' : 'Banni temporairement');
        }
        return true;
    });
    return { isBanned, banReason, banType };
}

async function getShopifyAccessToken() {
    const now = Date.now();
    if (shopifyAccessToken && now < shopifyTokenExpiresAt) {
        return shopifyAccessToken;
    }
    try {
        const response = await fetch(`https://${SHOPIFY_SHOP}/admin/oauth/access_token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                client_id: SHOPIFY_CLIENT_ID,
                client_secret: SHOPIFY_CLIENT_SECRET,
                grant_type: 'client_credentials'
            })
        });
        const data = await response.json();
        if (data.access_token) {
            shopifyAccessToken = data.access_token;
            shopifyTokenExpiresAt = now + (23 * 3600 * 1000);
            addLog("[ SHOPIFY ] Token d'accès Admin API obtenu avec succès !");
            return shopifyAccessToken;
        } else {
            addLog(`[ SHOPIFY TOKEN ERROR ] Réponse token : ${JSON.stringify(data)}`);
        }
    } catch (e) {
        addLog(`[ SHOPIFY EXCEPTION ] ${e.message}`);
    }
    return null;
}

async function findShopifyDiscountIdByCode(code) {
    const token = await getShopifyAccessToken();
    if (!token) return null;

    const query = `
        query {
            codeDiscountNodes(first: 5, query: "code:${code}") {
                edges {
                    node {
                        id
                        codeDiscount {
                            ... on DiscountCodeBasic {
                                title
                                summary
                            }
                        }
                    }
                }
            }
        }
    `;

    try {
        const response = await fetch(`https://${SHOPIFY_SHOP}/admin/api/2024-04/graphql.json`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Access-Token': token
            },
            body: JSON.stringify({ query })
        });
        const json = await response.json();
        addLog(`[ SHOPIFY FIND BY CODE RESP ] ${JSON.stringify(json)}`);
        const nodes = json.data?.codeDiscountNodes?.edges || [];
        if (nodes.length > 0) {
            return nodes[0].node.id;
        }
    } catch (e) {
        addLog(`[ SHOPIFY FIND EXCEPTION ] ${e.message}`);
    }
    return null;
}

async function createShopifyDiscountCode(code, amount) {
    const token = await getShopifyAccessToken();
    if (!token) {
        addLog("[ SHOPIFY DISCOUNT ERROR ] Impossible d'obtenir le token d'accès Shopify.");
        return { success: false, message: "Impossible de s'authentifier auprès de Shopify." };
    }

    const query = `
        mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
            discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
                codeDiscountNode {
                    id
                    codeDiscount {
                        ... on DiscountCodeBasic {
                            title
                            status
                        }
                    }
                }
                userErrors {
                    field
                    message
                }
            }
        }
    `;

    const startsAt = new Date().toISOString();
    const endsAt = new Date(Date.now() + (365 * 24 * 3600 * 1000)).toISOString();

    const variables = {
        basicCodeDiscount: {
            title: `Carte Cadeau ${code}`,
            code: code,
            startsAt: startsAt,
            endsAt: endsAt,
            usageLimit: 1,
            appliesOncePerCustomer: true,
            combinesWith: {
                orderDiscounts: false,
                productDiscounts: false,
                shippingDiscounts: false
            },
            customerSelection: {
                all: true
            },
            customerGets: {
                value: {
                    discountAmount: {
                        amount: parseFloat(amount).toFixed(2)
                    }
                },
                items: {
                    all: true
                }
            }
        }
    };

    try {
        const response = await fetch(`https://${SHOPIFY_SHOP}/admin/api/2024-04/graphql.json`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Access-Token': token
            },
            body: JSON.stringify({ query, variables })
        });
        const json = await response.json();
        addLog(`[ SHOPIFY GRAPHQL RESP ] ${JSON.stringify(json)}`);

        const errors = json.data?.discountCodeBasicCreate?.userErrors || [];
        if (errors.length > 0) {
            const errStr = errors.map(e => e.message).join(', ');
            addLog(`[ SHOPIFY DISCOUNT ERROR ] ${errStr}`);
            return { success: false, message: errStr };
        }

        const discountId = json.data?.discountCodeBasicCreate?.codeDiscountNode?.id;
        return { success: true, discountId: discountId };
    } catch (e) {
        addLog(`[ SHOPIFY GRAPHQL EXCEPTION ] ${e.message}`);
        return { success: false, message: e.message };
    }
}

async function updateShopifyDiscountCode(givenDiscountId, code, newAmount) {
    const token = await getShopifyAccessToken();
    if (!token) {
        addLog("[ SHOPIFY UPDATE ERROR ] Impossible d'obtenir le token d'accès Shopify.");
        return { success: false, message: "Impossible de s'authentifier auprès de Shopify." };
    }

    let discountId = givenDiscountId;
    if (!discountId) {
        addLog(`[ SHOPIFY UPDATE ] ID manquant en base local. Recherche de l'ID pour le code ${code}...`);
        discountId = await findShopifyDiscountIdByCode(code);
    }

    if (!discountId) {
        addLog(`[ SHOPIFY UPDATE ERROR ] Impossible de trouver la réduction pour le code ${code} dans Shopify.`);
        return { success: false, message: "Code de réduction introuvable dans Shopify." };
    }

    const query = `
        mutation discountCodeBasicUpdate($id: ID!, $basicCodeDiscount: DiscountCodeBasicInput!) {
            discountCodeBasicUpdate(id: $id, basicCodeDiscount: $basicCodeDiscount) {
                codeDiscountNode {
                    id
                    codeDiscount {
                        ... on DiscountCodeBasic {
                            title
                            status
                        }
                    }
                }
                userErrors {
                    field
                    message
                }
            }
        }
    `;

    const variables = {
        id: discountId,
        basicCodeDiscount: {
            title: `Carte Cadeau ${code}`,
            code: code,
            customerGets: {
                value: {
                    discountAmount: {
                        amount: parseFloat(newAmount).toFixed(2)
                    }
                },
                items: {
                    all: true
                }
            }
        }
    };

    try {
        const response = await fetch(`https://${SHOPIFY_SHOP}/admin/api/2024-04/graphql.json`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Access-Token': token
            },
            body: JSON.stringify({ query, variables })
        });
        const json = await response.json();
        addLog(`[ SHOPIFY UPDATE GRAPHQL RESP ] ${JSON.stringify(json)}`);

        const errors = json.data?.discountCodeBasicUpdate?.userErrors || [];
        if (errors.length > 0) {
            const errStr = errors.map(e => e.message).join(', ');
            addLog(`[ SHOPIFY UPDATE ERROR ] ${errStr}`);
            return { success: false, message: errStr };
        }

        return { success: true, discountId: discountId };
    } catch (e) {
        addLog(`[ SHOPIFY UPDATE EXCEPTION ] ${e.message}`);
        return { success: false, message: e.message };
    }
}

// Initialisations des fichiers par défaut
if (!fs.existsSync(STC_FILE)) writeJson(STC_FILE, { code: "4684", statue: "live" });
if (!fs.existsSync(SETTINGS_FILE)) writeJson(SETTINGS_FILE, { defaultIcon: "original", catIconEnabled: true });
if (!fs.existsSync(LIVE_FILE)) writeJson(LIVE_FILE, { isLive: false, title: "🔴 Live La Pépite Givrée", url: "https://lapepitegivree.fr/" });
if (!fs.existsSync(FLASH_MESSAGE_FILE)) writeJson(FLASH_MESSAGE_FILE, { active: false, adminName: "Admin", message: "", id: 0 });
if (!fs.existsSync(ANALYTICS_FILE)) writeJson(ANALYTICS_FILE, []);
if (!fs.existsSync(PAYMENTS_FILE)) writeJson(PAYMENTS_FILE, { totalRevenue: 0.00, subscriptionsCount: 0, donationsCount: 0 });
if (!fs.existsSync(BANS_FILE)) writeJson(BANS_FILE, []);
if (!fs.existsSync(REVIEWS_FILE)) writeJson(REVIEWS_FILE, []);
if (!fs.existsSync(GIFTCARDS_FILE)) writeJson(GIFTCARDS_FILE, []);
if (!fs.existsSync(GIFTCARDS_HISTORY_FILE)) writeJson(GIFTCARDS_HISTORY_FILE, []);
if (!fs.existsSync(MERCHANT_AUTH_FILE)) writeJson(MERCHANT_AUTH_FILE, { merchants: [], tempCode: "LPM123", currentCode: "LPM123", merchantId: "marchand.invite", isFirstLogin: true });

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => {
    const start = Date.now();
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    addLog(`[ REQ ] ${req.method} ${req.url} | IP: ${ip} | UA: ${req.headers['user-agent'] || 'UNKNOWN'}`);
    if (Object.keys(req.body || {}).length > 0) {
        addLog(`[ BODY ] ${JSON.stringify(req.body)}`);
    }
    if (Object.keys(req.query || {}).length > 0) {
        addLog(`[ QUERY ] ${JSON.stringify(req.query)}`);
    }
    res.on('finish', () => {
        const duration = Date.now() - start;
        addLog(`[ RES ] ${req.method} ${req.url} -> Status: ${res.statusCode} (${duration}ms)`);
    });
    next();
});

// =============================================================
// 1. TOUTES LES ROUTES API EN PREMIER (AVANT LES PAGES HTML)
// =============================================================

// NOTIFICATIONS PUSH (POST & GET)
app.all(['/notification.php', '/notification.php/', '/notifications.json', '/notifications.json/', '/api/notifications', '/api/notifications/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

        const notif = {
            id: Date.now(),
            title: req.body.title || 'Annonce La Pépite Givrée',
            message: req.body.message || '',
            url: req.body.url || 'https://lapepitegivree.fr/',
            timestamp: Math.floor(Date.now() / 1000)
        };

        writeJson(DATA_FILE, notif);
        pushToHistory(notif);
        addLog(`[ NOTIF PUSH ADMIN ] Diffusée : "${notif.title}"`);
        return res.json({ status: 'success', message: 'Notification diffusée avec succès !', notification: notif });
    }
    res.json(getLatestNotification());
});

// ADMIN ABUSE (POST & GET)
app.all(['/admin-abuse', '/admin-abuse/', '/api/admin-abuse', '/api/admin-abuse/', '/brainrot', '/api/brainrot'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        let config = readJson(ADMIN_ABUSE_FILE, {});
        const now = Date.now();
        if (req.body.music) {
            const enabled = Boolean(req.body.music.enabled);
            const durationMin = Number(req.body.music.durationMinutes) || 0;
            config.music = { enabled, durationMinutes: durationMin, endsAt: (enabled && durationMin > 0) ? now + (durationMin * 60 * 1000) : 0 };
        }
        if (req.body.crabRave) {
            const enabled = Boolean(req.body.crabRave.enabled);
            const durationMin = Number(req.body.crabRave.durationMinutes) || 0;
            config.crabRave = { enabled, durationMinutes: durationMin, endsAt: (enabled && durationMin > 0) ? now + (durationMin * 60 * 1000) : 0 };
        }
        if (req.body.strangerThings) {
            const enabled = Boolean(req.body.strangerThings.enabled);
            const durationMin = Number(req.body.strangerThings.durationMinutes) || 0;
            config.strangerThings = { enabled, durationMinutes: durationMin, endsAt: (enabled && durationMin > 0) ? now + (durationMin * 60 * 1000) : 0 };
        }
        if (req.body.wheelOfFortune) {
            const enabled = Boolean(req.body.wheelOfFortune.enabled);
            const durationMin = Number(req.body.wheelOfFortune.durationMinutes) || 0;
            config.wheelOfFortune = { enabled, durationMinutes: durationMin, endsAt: (enabled && durationMin > 0) ? now + (durationMin * 60 * 1000) : 0, rewards: req.body.wheelOfFortune.rewards || [] };
        }
        if (req.body.nyan) {
            const enabled = Boolean(req.body.nyan.enabled);
            const durationMin = Number(req.body.nyan.durationMinutes) || 0;
            config.nyan = { enabled, durationMinutes: durationMin, endsAt: (enabled && durationMin > 0) ? now + (durationMin * 60 * 1000) : 0 };
        }
        if (req.body.oiia) {
            const enabled = Boolean(req.body.oiia.enabled);
            const durationMin = Number(req.body.oiia.durationMinutes) || 0;
            config.oiia = { enabled, durationMinutes: durationMin, endsAt: (enabled && durationMin > 0) ? now + (durationMin * 60 * 1000) : 0 };
        }
        if (req.body.eventTitle !== undefined) config.eventTitle = req.body.eventTitle;
        writeJson(ADMIN_ABUSE_FILE, config);
        addLog(`[ ADMIN ABUSE ADMIN ] Configuration mise à jour.`);
        return res.json({ status: 'success', message: 'Mode Admin Abusé mis à jour avec succès !', config });
    }
    res.json(readJson(ADMIN_ABUSE_FILE, {}));
});

app.all(['/api/admin-abuse/stop', '/admin-abuse/stop'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    const defaultConfig = {
        music: { enabled: false, durationMinutes: 0, endsAt: 0 },
        crabRave: { enabled: false, durationMinutes: 0, endsAt: 0 },
        wheelOfFortune: { enabled: false, durationMinutes: 0, endsAt: 0, rewards: [] },
        strangerThings: { enabled: false, durationMinutes: 0, endsAt: 0 },
        nyan: { enabled: false, durationMinutes: 0, endsAt: 0 },
        oiia: { enabled: false, durationMinutes: 0, endsAt: 0 },
        eventTitle: ""
    };
    writeJson(ADMIN_ABUSE_FILE, defaultConfig);
    addLog(`[ ADMIN ABUSE STOP ] Événements arrêtés.`);
    res.json({ status: 'success', message: 'Tous les événements ont été arrêtés avec succès !' });
});

// STC (App code & statue - POST & GET)
app.all(['/stc', '/stc.json', '/statue.json', '/api/stc', '/api/stc/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        const newCode = req.body.code || '4684';
        const newStatue = req.body.statue || 'live';
        const stcData = { code: newCode, statue: newStatue };
        writeJson(STC_FILE, stcData);
        addLog(`[ STC ADMIN ] Mis à jour : code=${newCode}, statue=${newStatue}`);
        return res.json({ status: 'success', message: 'Statut de l\'application mis à jour avec succès !', stc: stcData });
    }

    const appMode = req.headers['x-app-mode'];
    if (appMode === 'merchant') {
        return res.json({ code: "4684", statue: "live", banned: false });
    }

    const userId = req.query.userId || req.headers['user-id'] || '';
    const androidId = req.query.androidId || req.headers['android-id'] || '';
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';

    const banCheck = isUserBanned(userId, androidId, clientIp);
    const stc = readJson(STC_FILE, { code: "4684", statue: "live" });

    if (banCheck.isBanned) {
        return res.json({
            code: stc.code,
            statue: "banned",
            banned: true,
            banType: banCheck.banType,
            reason: banCheck.banReason
        });
    }

    res.json(stc);
});

// FLASH MESSAGE (POST & GET)
app.all(['/flash-message', '/flash-message.json', '/api/flash-message', '/api/flash-message/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        const flashData = {
            id: Date.now(),
            active: Boolean(req.body.active !== false),
            adminName: req.body.adminName || 'Nono',
            message: req.body.message || '',
            createdAt: Date.now()
        };
        writeJson(FLASH_MESSAGE_FILE, flashData);
        if (flashData.active && flashData.message) {
            const notif = {
                id: flashData.id,
                title: `💬 Message de ${flashData.adminName}`,
                message: flashData.message,
                url: "https://lapepitegivree.fr/",
                timestamp: Math.floor(Date.now() / 1000)
            };
            writeJson(DATA_FILE, notif);
            pushToHistory(notif);
        }
        addLog(`[ FLASH ADMIN ] Diffusion du message de ${flashData.adminName}`);
        return res.json({ status: 'success', message: 'Message flash diffusé !', flashData });
    }
    res.json(readJson(FLASH_MESSAGE_FILE, { active: false, adminName: "Admin", message: "", id: 0 }));
});

// PEPITE DU JOUR (POST & GET)
app.all(['/pepite-du-jour', '/pepite-du-jour.json', '/api/pepite-du-jour', '/api/pepite-du-jour/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        const pepite = { title: req.body.title || 'La Pépite du jour', description: req.body.description || '', url: req.body.url || 'https://lapepitegivree.fr/', updatedAt: Date.now() };
        writeJson(PEPITE_FILE, pepite);
        addLog(`[ PÉPITE ADMIN ] Mise à jour : ${pepite.title}`);
        return res.json({ status: 'success', message: 'Pépite du jour mise à jour !', pepite });
    }
    res.json(readJson(PEPITE_FILE, { title: "La Pépite du jour", description: "Découvrez notre création exclusive !", url: "https://lapepitegivree.fr/" }));
});

// SECRET LAUNCHES (POST & GET)
app.all(['/secret-launches', '/secret-launches.json', '/api/secret-launches', '/api/secret-launches/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        let launches = readJson(LAUNCHES_FILE, []);
        const hoursFromNow = Number(req.body.timerHours) || 24;
        const newLaunch = { id: Date.now(), title: req.body.title, description: req.body.description, targetTimestamp: Date.now() + (hoursFromNow * 3600 * 1000), url: req.body.url };
        launches.unshift(newLaunch);
        writeJson(LAUNCHES_FILE, launches);
        addLog(`[ LAUNCH ADMIN ] Nouveau lancement programmé : ${newLaunch.title}`);
        return res.json({ status: 'success', message: 'Lancement Givré programmé !', launch: newLaunch });
    }
    res.json(readJson(LAUNCHES_FILE, []));
});

// LIVE STREAM (POST & GET)
app.all(['/live', '/live.json', '/api/live', '/api/live/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        const liveStatus = {
            isLive: Boolean(req.body.isLive),
            title: req.body.title || '🔴 Le créateur est en live !',
            url: req.body.url || 'https://lapepitegivree.fr/',
            updatedAt: Date.now()
        };
        writeJson(LIVE_FILE, liveStatus);
        if (liveStatus.isLive) {
            const autoNotif = {
                id: Date.now(),
                title: liveStatus.title,
                message: "Viens le rejoindre dès maintenant sur le live !",
                url: liveStatus.url,
                timestamp: Math.floor(Date.now() / 1000)
            };
            writeJson(DATA_FILE, autoNotif);
            pushToHistory(autoNotif);
        }
        addLog(`[ LIVE ADMIN ] Statut mis à jour : isLive=${liveStatus.isLive}`);
        return res.json({ status: 'success', message: 'Statut du live mis à jour !', liveStatus });
    }
    res.json(readJson(LIVE_FILE, { isLive: false, title: "Live La Pépite", url: "" }));
});

// CARTES CADEAUX MARCHAND
app.get(['/api/merchant/giftcard/consult', '/api/merchant/giftcard/consult/', '/merchant/giftcard/consult', '/merchant/giftcard/consult/'], (req, res) => {
    try {
        const rawCode = req.query.code;
        const code = normalizeGiftCardCode(rawCode);

        if (!validateGiftCardFormat(code)) {
            return res.status(400).json({ status: 'error', message: 'Le format du code est invalide. Format requis : Aa-000-aA (ex: AB-482-XY)' });
        }

        const cards = readJson(GIFTCARDS_FILE, []);
        const found = cards.find(c => c.code === code);

        if (!found) {
            pushGiftCardHistory(code, 'Consultation', 'Non activée', 'Carte non activée en base de données');
            return res.json({
                status: 'success',
                state: 'Non activée',
                code: code,
                amount: 0.00,
                message: 'Cette carte cadeau n\'a pas encore été activée.'
            });
        }

        const now = Date.now();
        let computedState = found.state;
        if (computedState === 'Active' && found.expiresAt && now > found.expiresAt) {
            computedState = 'Expirée';
        }

        pushGiftCardHistory(code, 'Consultation', computedState, `Montant: ${found.amount}€`);

        res.json({
            status: 'success',
            state: computedState,
            card: {
                code: found.code,
                amount: found.amount,
                state: computedState,
                activatedAt: found.activatedAt,
                expiresAt: found.expiresAt,
                usedAt: found.usedAt || null
            }
        });
    } catch(e) {
        res.status(500).json({ status: 'error', message: e.message });
    }
});

app.post(['/api/merchant/giftcard/activate', '/api/merchant/giftcard/activate/', '/merchant/giftcard/activate', '/merchant/giftcard/activate/'], async (req, res) => {
    try {
        const rawCode = req.body.code;
        const code = normalizeGiftCardCode(rawCode);
        const amount = Number(req.body.amount);

        if (!validateGiftCardFormat(code)) {
            return res.status(400).json({ status: 'error', message: 'Format du code invalide. Exemple requis : AB-482-XY' });
        }

        if (isNaN(amount) || amount < 1.00 || amount > 500.00) {
            return res.status(400).json({ status: 'error', message: 'Le montant doit être compris entre 1,00 € et 500,00 €' });
        }

        let cards = readJson(GIFTCARDS_FILE, []);
        const existing = cards.find(c => c.code === code);

        if (existing) {
            pushGiftCardHistory(code, 'Activation Refusée', 'Doublon', `La carte a déjà été activée le ${new Date(existing.activatedAt).toLocaleDateString()}`);
            return res.status(400).json({ status: 'error', message: `Cette carte (${code}) a déjà été activée !` });
        }

        addLog(`[ ACTIVATION CARTE ] Création dans Shopify pour ${code} (${amount}€)...`);
        const shopifyResult = await createShopifyDiscountCode(code, amount);

        if (!shopifyResult.success) {
            pushGiftCardHistory(code, 'Activation Échouée', 'Erreur Shopify', shopifyResult.message);
            return res.status(500).json({ status: 'error', message: `Erreur Shopify : ${shopifyResult.message}` });
        }

        const now = Date.now();
        const expiresAt = now + (365 * 24 * 3600 * 1000);

        const newCard = {
            id: Date.now(),
            code: code,
            amount: amount,
            state: 'Active',
            shopifyDiscountId: shopifyResult.discountId || '',
            activatedAt: now,
            expiresAt: expiresAt,
            usedAt: null
        };

        cards.unshift(newCard);
        writeJson(GIFTCARDS_FILE, cards);
        pushGiftCardHistory(code, 'Activation Réussie', 'Active', `Montant: ${amount}€, Valide jusqu'au ${new Date(expiresAt).toLocaleDateString()}`);

        addLog(`[ ACTIVATION CARTE SUCCÈS ] Code ${code} activé avec succès (${amount}€)`);
        res.json({
            status: 'success',
            message: `Carte cadeau ${code} activée avec succès pour ${amount.toFixed(2)} € !`,
            card: newCard
        });
    } catch(e) {
        res.status(500).json({ status: 'error', message: e.message });
    }
});

app.post(['/api/merchant/giftcard/modify', '/api/merchant/giftcard/modify/', '/merchant/giftcard/modify', '/merchant/giftcard/modify/'], async (req, res) => {
    try {
        const rawCode = req.body.code;
        const code = normalizeGiftCardCode(rawCode);
        const newAmount = Number(req.body.newAmount);

        if (!validateGiftCardFormat(code)) {
            return res.status(400).json({ status: 'error', message: 'Format du code invalide. Exemple requis : AB-482-XY' });
        }

        if (isNaN(newAmount) || newAmount < 1.00 || newAmount > 500.00) {
            return res.status(400).json({ status: 'error', message: 'Le montant doit être compris entre 1,00 € et 500,00 €' });
        }

        let cards = readJson(GIFTCARDS_FILE, []);
        const cardIndex = cards.findIndex(c => c.code === code);

        let card = cardIndex !== -1 ? cards[cardIndex] : null;

        if (card && card.state === 'Utilisée') {
            pushGiftCardHistory(code, 'Modification Bloquée', 'Utilisée', 'Tentative de modification d\'une carte déjà utilisée');
            return res.status(400).json({ status: 'error', message: 'Impossible de modifier une carte cadeau déjà utilisée !' });
        }

        addLog(`[ MODIFICATION CARTE SHOPIFY ] Mise à jour dans Shopify pour ${code} -> ${newAmount}€...`);
        const shopifyResult = await updateShopifyDiscountCode(card ? card.shopifyDiscountId : null, code, newAmount);

        if (!shopifyResult.success) {
            pushGiftCardHistory(code, 'Modification Échouée', 'Erreur Shopify', shopifyResult.message);
            return res.status(500).json({ status: 'error', message: `Erreur Shopify : ${shopifyResult.message}` });
        }

        const now = Date.now();
        if (!card) {
            card = {
                id: now,
                code: code,
                amount: newAmount,
                state: 'Active',
                shopifyDiscountId: shopifyResult.discountId || '',
                activatedAt: now,
                expiresAt: now + (365 * 24 * 3600 * 1000),
                updatedAt: now
            };
            cards.unshift(card);
        } else {
            card.amount = newAmount;
            card.updatedAt = now;
            if (shopifyResult.discountId) card.shopifyDiscountId = shopifyResult.discountId;
            cards[cardIndex] = card;
        }

        writeJson(GIFTCARDS_FILE, cards);

        pushGiftCardHistory(code, 'Modification Montant', 'Succès', `Nouveau montant: ${newAmount}€`);
        addLog(`[ MODIFICATION CARTE SUCCÈS ] Code ${code} mis à jour dans Shopify : ${newAmount}€`);

        res.json({
            status: 'success',
            message: `Le montant de la carte ${code} a été mis à jour dans Shopify à ${newAmount.toFixed(2)} € !`,
            card: card
        });
    } catch(e) {
        res.status(500).json({ status: 'error', message: e.message });
    }
});

app.get(['/api/merchant/giftcard/list', '/api/merchant/giftcard/list/', '/merchant/giftcard/list', '/merchant/giftcard/list/'], (req, res) => {
    try {
        const cards = readJson(GIFTCARDS_FILE, []);
        const history = readJson(GIFTCARDS_HISTORY_FILE, []);
        res.json({
            status: 'success',
            cards: cards,
            history: history
        });
    } catch(e) {
        res.status(500).json({ status: 'error', message: e.message });
    }
});

// AUTHENTIFICATION & GESTION COMPTES MARCHANDS
app.get(['/api/admin/merchant/list', '/admin/merchant/list'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const auth = readJson(MERCHANT_AUTH_FILE, { merchants: [] });
    res.json({ status: 'success', merchants: auth.merchants || [] });
});

app.all(['/api/admin/merchant/reset-password', '/admin/merchant/reset-password'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    const merchantId = req.body.merchantId ? req.body.merchantId.trim().toLowerCase() : '';
    let auth = readJson(MERCHANT_AUTH_FILE, { merchants: [] });
    if (!auth.merchants) auth.merchants = [];

    const m = auth.merchants.find(x => x.merchantId.toLowerCase() === merchantId);
    const newTempCode = "LPM" + Math.floor(100 + Math.random() * 900);

    if (m) {
        m.tempCode = newTempCode;
        m.currentCode = newTempCode;
        m.isFirstLogin = true;
        m.status = 'active';
    } else {
        auth.merchants.push({
            merchantId: merchantId,
            tempCode: newTempCode,
            currentCode: newTempCode,
            isFirstLogin: true,
            status: 'active'
        });
    }

    writeJson(MERCHANT_AUTH_FILE, auth);
    addLog(`[ MERCHANT RESET ] Mot de passe réinitialisé pour ${merchantId} : ${newTempCode}`);
    res.json({ status: 'success', message: `Mot de passe réinitialisé pour ${merchantId} ! Nouveau code temp : ${newTempCode}`, tempCode: newTempCode });
});

app.all(['/api/admin/merchant/delete', '/admin/merchant/delete'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    const targets = req.body.merchantIds || (req.body.merchantId ? [req.body.merchantId] : []);
    let auth = readJson(MERCHANT_AUTH_FILE, { merchants: [] });
    if (!auth.merchants) auth.merchants = [];

    let count = 0;
    auth.merchants.forEach(m => {
        if (targets.some(t => t.toLowerCase() === m.merchantId.toLowerCase())) {
            m.status = 'deleted';
            m.deletedAt = Date.now();
            count++;
        }
    });

    writeJson(MERCHANT_AUTH_FILE, auth);
    addLog(`[ MERCHANT DELETE ] ${count} compte(s) marchand(s) marqué(s) comme supprimé(s).`);
    res.json({ status: 'success', message: `${count} compte(s) marchand(s) supprimé(s) avec succès !` });
});

app.all(['/api/merchant/auth/status', '/merchant/auth/status'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const merchantId = (req.query.merchantId || req.body.merchantId || '').trim().toLowerCase();
    const auth = readJson(MERCHANT_AUTH_FILE, { merchants: [] });
    const m = (auth.merchants || []).find(x => x.merchantId.toLowerCase() === merchantId);

    if (m && m.status === 'deleted') {
        return res.json({
            status: 'deleted',
            message: 'Votre compte marchand a été supprimé par l\'administrateur.'
        });
    }

    res.json({ status: 'active' });
});

app.all(['/api/merchant/auth/login', '/merchant/auth/login'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const code = req.body.code ? req.body.code.trim() : '';
    const merchantId = req.body.merchantId ? req.body.merchantId.trim().toLowerCase() : '';
    const auth = readJson(MERCHANT_AUTH_FILE, { merchants: [], currentCode: "LPM123", isFirstLogin: true });

    let matchedMerchant = null;
    if (auth.merchants && auth.merchants.length > 0) {
        matchedMerchant = auth.merchants.find(m => (!merchantId || m.merchantId.toLowerCase() === merchantId) && (code === m.currentCode || code === m.tempCode));
    }
    const matchGlobal = (code === auth.currentCode || code === auth.tempCode) && (!merchantId || merchantId === auth.merchantId || !auth.merchantId);

    if (matchedMerchant && matchedMerchant.status === 'deleted') {
        return res.status(403).json({
            status: 'deleted',
            message: 'Votre compte marchand a été supprimé par l\'administrateur.'
        });
    }

    if (matchedMerchant || matchGlobal) {
        const isFirst = matchedMerchant ? matchedMerchant.isFirstLogin : auth.isFirstLogin;
        res.json({
            status: 'success',
            isFirstLogin: isFirst,
            message: 'Connexion marchand réussie !'
        });
    } else {
        res.status(401).json({ status: 'error', message: 'Identifiant ou code d\'accès marchand invalide.' });
    }
});

app.all(['/api/merchant/auth/change-password', '/merchant/auth/change-password'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const merchantId = req.body.merchantId ? req.body.merchantId.trim().toLowerCase() : '';
    const newCode = req.body.newCode ? req.body.newCode.trim() : '';

    if (newCode.length < 4) {
        return res.status(400).json({ status: 'error', message: 'Le nouveau code doit contenir au moins 4 caractères.' });
    }

    let auth = readJson(MERCHANT_AUTH_FILE, { merchants: [], currentCode: "LPM123", isFirstLogin: true });
    if (auth.merchants && auth.merchants.length > 0) {
        const m = auth.merchants.find(x => x.merchantId.toLowerCase() === merchantId);
        if (m) {
            m.currentCode = newCode;
            m.isFirstLogin = false;
            m.status = 'active';
        }
    }
    auth.currentCode = newCode;
    auth.isFirstLogin = false;
    writeJson(MERCHANT_AUTH_FILE, auth);

    addLog(`[ MERCHANT AUTH ] Mot de passe définitif mis à jour.`);
    res.json({ status: 'success', message: 'Mot de passe définitif enregistré avec succès !' });
});

app.all(['/api/admin/merchant/generate', '/admin/merchant/generate'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    let rawName = req.body.fullName || req.body.merchantId || 'marchand.invite';
    let formattedId = rawName.toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]/g, ".")
        .replace(/\.+/g, ".")
        .replace(/^\.|\.$/g, "");

    if (!formattedId) formattedId = "marchand.invite";

    const tempPass = "LPM" + Math.floor(100 + Math.random() * 900);

    let auth = readJson(MERCHANT_AUTH_FILE, { merchants: [], currentCode: "LPM123", isFirstLogin: true });
    if (!auth.merchants) auth.merchants = [];

    const existing = auth.merchants.find(m => m.merchantId.toLowerCase() === formattedId);
    if (existing) {
        existing.tempCode = tempPass;
        existing.currentCode = tempPass;
        existing.isFirstLogin = true;
        existing.status = 'active';
    } else {
        auth.merchants.push({
            merchantId: formattedId,
            tempCode: tempPass,
            currentCode: tempPass,
            isFirstLogin: true,
            status: 'active'
        });
    }
    auth.currentCode = tempPass;
    auth.tempCode = tempPass;
    auth.merchantId = formattedId;
    auth.isFirstLogin = true;

    writeJson(MERCHANT_AUTH_FILE, auth);

    const setupLink = `https://lapepitegivree.up.railway.app/merchant-setup?code=${tempPass}&id=${encodeURIComponent(formattedId)}`;
    const printCardUrl = `https://lapepitegivree.up.railway.app/merchant-card?id=${encodeURIComponent(formattedId)}&pass=${encodeURIComponent(tempPass)}&link=${encodeURIComponent(setupLink)}`;

    addLog(`[ MERCHANT CARD ] Carte d'invitation générée pour ${formattedId}`);
    res.json({ status: 'success', setupLink: setupLink, printCardUrl: printCardUrl, merchantId: formattedId, tempCode: tempPass });
});

// Support & Reviews & Analytics & Bans & Payments
app.all(['/api/support', '/api/support/', '/support', '/support/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        let messages = readJson(SUPPORT_FILE, []);
        const ticketId = Date.now();
        const newMsg = { id: ticketId, name: req.body.name || 'Client', email: req.body.email || '', message: req.body.message || '', reply: '', status: 'En attente', timestamp: Date.now() };
        messages.unshift(newMsg);
        writeJson(SUPPORT_FILE, messages);
        addLog(`[ SUPPORT CLIENT ] Nouveau message de ${newMsg.name} (ID: ${ticketId})`);
        return res.json({ status: 'success', ticket: newMsg });
    }
    res.json(readJson(SUPPORT_FILE, []));
});

app.all(['/api/support/reply', '/api/support/reply/', '/support/reply', '/support/reply/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        let messages = readJson(SUPPORT_FILE, []);
        const msgId = Number(req.body.id);
        const replyText = req.body.reply || '';
        messages.forEach(m => { if (m.id === msgId) { m.reply = replyText; m.status = 'Répondu'; } });
        writeJson(SUPPORT_FILE, messages);
        addLog(`[ SUPPORT ADMIN ] Réponse envoyée pour le ticket #${msgId}`);
        return res.json({ status: 'success', message: 'Réponse transmise !' });
    }
    res.json({ status: 'error', message: 'Méthode non autorisée' });
});

app.all(['/api/reviews', '/api/reviews/', '/reviews', '/reviews/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        let reviews = readJson(REVIEWS_FILE, []);
        const newReview = {
            id: Date.now(),
            name: req.body.name || 'Utilisateur Anonyme',
            rating: Number(req.body.rating) || 5,
            comment: req.body.comment || '',
            timestamp: Date.now()
        };
        reviews.unshift(newReview);
        if (reviews.length > 100) reviews = reviews.slice(0, 100);
        writeJson(REVIEWS_FILE, reviews);
        addLog(`[ AVIS & SUGGESTION ] Nouvel avis de ${newReview.name} (${newReview.rating}⭐)`);
        return res.json({ status: 'success', message: 'Merci pour votre avis ou suggestion !', review: newReview });
    }
    res.json(readJson(REVIEWS_FILE, []));
});

app.all(['/api/reviews/delete', '/api/reviews/delete/', '/reviews/delete', '/reviews/delete/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'POST') {
        const key = req.body.secret_key || req.headers['secret-key'];
        if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });
        let reviews = readJson(REVIEWS_FILE, []);
        const reviewId = Number(req.body.id);
        reviews = reviews.filter(r => r.id !== reviewId);
        writeJson(REVIEWS_FILE, reviews);
        addLog(`[ AVIS ADMIN ] Avis ${reviewId} supprimé.`);
        return res.json({ status: 'success', message: 'Avis supprimé !' });
    }
    res.json({ status: 'error', message: 'Méthode non autorisée' });
});

app.get(['/api/analytics', '/api/analytics/', '/analytics', '/analytics/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.json({
        analytics: readJson(ANALYTICS_FILE, []),
        payments: readJson(PAYMENTS_FILE, { totalRevenue: 0.00, subscriptionsCount: 0, donationsCount: 0 }),
        bans: readJson(BANS_FILE, [])
    });
});

app.post(['/api/analytics/track', '/api/analytics/track/', '/analytics/track', '/analytics/track/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    let analytics = readJson(ANALYTICS_FILE, []);
    const userId = req.body.userId || 'ANONYMOUS';
    const androidId = req.body.androidId || '';
    const email = req.body.email || 'Non connecté';
    const page = req.body.page || 'Accueil / App Opened';
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';

    const existingIndex = analytics.findIndex(a => a.userId === userId || (androidId && a.androidId === androidId));
    if (existingIndex !== -1) {
        analytics[existingIndex].email = (email !== 'Non connecté' && email !== '') ? email : analytics[existingIndex].email;
        if (androidId) analytics[existingIndex].androidId = androidId;
        if (clientIp) analytics[existingIndex].ip = clientIp.split(',')[0].trim();
        analytics[existingIndex].page = page;
        analytics[existingIndex].visits = (analytics[existingIndex].visits || 1) + 1;
        analytics[existingIndex].lastVisit = Date.now();
    } else {
        analytics.unshift({
            userId: userId,
            androidId: androidId,
            ip: clientIp.split(',')[0].trim(),
            email: email,
            page: page,
            visits: 1,
            lastVisit: Date.now()
        });
    }

    if (analytics.length > 50) analytics = analytics.slice(0, 50);
    writeJson(ANALYTICS_FILE, analytics);
    res.json({ status: 'success', message: 'Tracking enregistré' });
});

app.all(['/api/admin/dissociate-email', '/api/admin/dissociate-email/', '/admin/dissociate-email', '/admin/dissociate-email/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    let analytics = readJson(ANALYTICS_FILE, []);
    const targetUserId = req.body.userId || '';

    let found = false;
    analytics.forEach(a => {
        if (a.userId === targetUserId) {
            a.email = 'Non connecté';
            found = true;
        }
    });

    if (found) {
        writeJson(ANALYTICS_FILE, analytics);
        addLog(`[ DISSOCIATION ADMIN ] E-mail dissocié pour l'utilisateur ${targetUserId}`);
        return res.json({ status: 'success', message: `E-mail dissocié pour ${targetUserId} !` });
    }
    res.status(404).json({ status: 'error', message: 'Utilisateur non trouvé' });
});

app.all(['/api/admin/ban', '/api/admin/ban/', '/api/ban', '/api/ban/', '/admin/ban', '/admin/ban/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    let bans = readJson(BANS_FILE, []);
    let analytics = readJson(ANALYTICS_FILE, []);

    const targetUserId = req.body.userId || '';
    let targetAndroidId = req.body.androidId || '';
    let targetIp = req.body.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';

    const userTrack = analytics.find(a => a.userId === targetUserId || (targetAndroidId && a.androidId === targetAndroidId));
    if (userTrack) {
        if (userTrack.androidId) targetAndroidId = userTrack.androidId;
        if (userTrack.ip) targetIp = userTrack.ip;
    }

    if (targetIp.includes(',')) targetIp = targetIp.split(',')[0].trim();

    const now = Date.now();
    const expiresAt = req.body.type === 'temp' ? now + ((Number(req.body.durationHours) || 24) * 3600 * 1000) : 0;

    bans.push({
        userId: targetUserId,
        androidId: targetAndroidId,
        ip: targetIp,
        type: req.body.type || 'permanent',
        reason: req.body.reason || 'Violation des règles d\'utilisation',
        bannedAt: now,
        expiresAt: expiresAt
    });

    writeJson(BANS_FILE, bans);
    addLog(`[ BAN ADMIN ] Utilisateur banni : ID=${targetUserId}, Type=${req.body.type}, Motif=${req.body.reason}`);
    res.json({ status: 'success', message: `Utilisateur ${targetUserId} banni avec succès !` });
});

app.all(['/api/admin/unban', '/api/admin/unban/', '/api/unban', '/api/unban/', '/admin/unban', '/admin/unban/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const key = req.body.secret_key || req.headers['secret-key'];
    if (key !== SECRET_KEY && key !== 'lpdev') return res.status(403).json({ status: 'error', message: 'Clé invalide' });

    let bans = readJson(BANS_FILE, []);
    const target = req.body.userId || req.body.target || '';

    if (!target) {
        return res.status(400).json({ status: 'error', message: 'ID ou cible requise pour le débannissement' });
    }

    bans = bans.filter(b => b.userId !== target && b.androidId !== target && b.ip !== target);
    writeJson(BANS_FILE, bans);

    addLog(`[ UNBAN ADMIN ] Débannissement effectué pour : ${target}`);
    res.json({ status: 'success', message: `Utilisateur ${target} débanni avec succès !` });
});

app.all(['/api/payments/record', '/api/payments/record/', '/payments/record', '/payments/record/'], (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    let payments = readJson(PAYMENTS_FILE, { totalRevenue: 0.00, subscriptionsCount: 0, donationsCount: 0 });
    const type = req.body.type;
    const amount = Number(req.body.amount) || 0;

    if (type === 'subscription') {
        payments.totalRevenue += amount;
        payments.subscriptionsCount += 1;
    } else if (type === 'donation') {
        payments.totalRevenue += amount;
        payments.donationsCount += 1;
    }

    writeJson(PAYMENTS_FILE, payments);
    addLog(`[ PAYMENT RECORD ] ${type} de ${amount} € enregistré.`);
    res.json({ status: 'success', payments });
});


// =============================================================
// 2. PAGES HTML ET ROUTES WEB EN SECOND
// =============================================================

// ROUTE CARTE D'INVITATION IMPRIMABLE AVEC QR CODE
app.get('/merchant-card', (req, res) => {
    const merchantId = req.query.id || 'marchand.invite';
    const tempPass = req.query.pass || 'LPM123';
    const setupLink = req.query.link || 'https://lapepitegivree.fr/merchant-setup';
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(setupLink)}`;

    res.send(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <title>Carte d'Invitation Marchand - La Pépite Givrée</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
                body { background: #e0e0e0; font-family: 'Poppins', sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
                .card { background: #ffffff; color: #202223; width: 480px; padding: 35px; border-radius: 16px; box-shadow: 0 10px 30px rgba(0,0,0,0.15); border: 2px solid #008060; position: relative; box-sizing: border-box; text-align: center; }
                .header { border-bottom: 2px solid #f6f6f7; padding-bottom: 15px; margin-bottom: 20px; }
                .logo { font-size: 22px; font-weight: 700; color: #008060; }
                .subtitle { font-size: 12px; color: #6d7175; text-transform: uppercase; letter-spacing: 1px; margin-top: 4px; }
                .section { margin-bottom: 15px; text-align: left; }
                .label { font-size: 12px; color: #5c5f62; font-weight: 600; }
                .value { background: #f6f6f7; padding: 10px 14px; border-radius: 8px; font-size: 15px; font-weight: 700; color: #202223; margin-top: 4px; border: 1px solid #e1e3e5; font-family: monospace; word-break: break-all; }
                .qrcode-container { margin: 15px 0; }
                .qrcode-container img { width: 140px; height: 140px; border: 1px solid #e1e3e5; padding: 6px; border-radius: 8px; background: #fff; }
                .password-box { border: 2px dashed #008060; padding: 15px; border-radius: 8px; background: #f0fdf4; margin-top: 20px; text-align: center; }
                .password-box p { margin: 0 0 8px 0; font-size: 13px; font-weight: 600; color: #004c3f; }
                .signature-line { border-bottom: 1px dotted #8c9196; height: 35px; margin-top: 10px; }
                .footer { text-align: center; margin-top: 20px; font-size: 11px; color: #8c9196; }
                .print-btn { background: #008060; color: #fff; border: none; padding: 12px; width: 100%; border-radius: 8px; font-weight: 600; cursor: pointer; margin-top: 20px; font-size: 14px; }
                @media print {
                    body { background: #fff; }
                    .print-btn { display: none; }
                    .card { box-shadow: none; border: 2px solid #008060; width: 100%; max-width: none; }
                }
            </style>
        </head>
        <body>
            <div class="card">
                <div class="header">
                    <div class="logo">💎 La Pépite Givrée</div>
                    <div class="subtitle">Carte d'Invitation & Accès Espace Marchand</div>
                </div>

                <div class="qrcode-container">
                    <img src="${qrCodeUrl}" alt="QR Code d'accès">
                    <div style="font-size:11px; color:#5c5f62; margin-top:6px;">Scannez pour installer l'application</div>
                </div>

                <div class="section">
                    <div class="label">Identifiant Marchand (ID) :</div>
                    <div class="value">${merchantId}</div>
                </div>

                <div class="section">
                    <div class="label">Mot de passe temporaire :</div>
                    <div class="value">${tempPass}</div>
                </div>

                <div class="password-box">
                    <p>✍️ Espace réservé pour noter votre nouveau mot de passe définitif :</p>
                    <div class="signature-line"></div>
                </div>

                <div class="footer">
                    @Skyfactory - La Pépite Givrée copyright 2026 - 2027
                </div>

                <button class="print-btn" onclick="window.print()">🖨️ Télécharger en PDF / Imprimer</button>
            </div>
        </body>
        </html>
    `);
});

// ROUTE WEB DE CONFIGURATION DU LIEN MARCHAND (Navigateur Web)
app.all('/merchant-setup', (req, res) => {
    const code = req.query.code || req.body.code || 'LPM123';
    const merchantId = req.query.id || req.body.merchantId || 'marchand.invite';
    let auth = readJson(MERCHANT_AUTH_FILE, { tempCode: "LPM123", currentCode: "LPM123", merchantId: "marchand.invite", isFirstLogin: true });
    const step = req.body.step || 'login';

    if (req.method === 'POST') {
        if (step === 'login') {
            const inputCode = req.body.code || '';
            const inputId = req.body.merchantId || '';
            if ((inputCode === auth.currentCode || inputCode === auth.tempCode)) {
                return res.send(`
                    <!DOCTYPE html>
                    <html lang="fr">
                    <head>
                        <meta charset="UTF-8">
                        <title>Nouveau mot de passe - La Pépite Givrée</title>
                        <style>
                            @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
                            body { background: #f6f6f7; color: #202223; font-family: 'Poppins', sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
                            .box { background: #ffffff; padding: 35px; border-radius: 12px; border: 1px solid #e1e3e5; box-shadow: 0 4px 12px rgba(0,0,0,0.05); max-width: 400px; width: 100%; text-align: center; }
                            h1 { color: #008060; font-size: 22px; margin-top: 0; }
                            p { color: #6d7175; font-size: 14px; }
                            input { width: 100%; padding: 12px 14px; margin: 12px 0; background: #ffffff; border: 1px solid #8c9196; color: #202223; border-radius: 8px; box-sizing: border-box; font-family: 'Poppins', sans-serif; font-size: 14px; }
                            .btn { background: #008060; color: #ffffff; padding: 12px 20px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; width: 100%; transition: background 0.2s; font-size: 14px; }
                            .btn:hover { background: #006e52; }
                        </style>
                    </head>
                    <body>
                        <div class="box">
                            <h1>🔑 Définir votre mot de passe définitif</h1>
                            <p>Entrez votre nouveau code d'accès permanent :</p>
                            <form method="POST" action="/merchant-setup">
                                <input type="hidden" name="step" value="password">
                                <input type="hidden" name="code" value="${inputCode}">
                                <input type="hidden" name="merchantId" value="${inputId}">
                                <input type="password" name="newPassword" placeholder="Nouveau mot de passe (min. 4 car.)" required>
                                <button type="submit" class="btn">Valider & Installer l'App</button>
                            </form>
                        </div>
                    </body>
                    </html>
                `);
            } else {
                return res.send(`
                    <!DOCTYPE html>
                    <html lang="fr"><body style="background:#f6f6f7;color:#202223;font-family:'Poppins',sans-serif;padding:40px;text-align:center;">
                    <h2 style="color:#d82c0d;">❌ Identifiant ou code temporaire incorrect</h2>
                    <a href="/merchant-setup?code=${code}&id=${encodeURIComponent(merchantId)}" style="color:#008060;font-weight:600;">Réessayer</a>
                    </body></html>
                `);
            }
        } else if (step === 'password') {
            const newPassword = req.body.newPassword ? req.body.newPassword.trim() : '';
            const inputId = req.body.merchantId || merchantId;
            if (newPassword.length >= 4) {
                auth.currentCode = newPassword;
                auth.isFirstLogin = false;
                writeJson(MERCHANT_AUTH_FILE, auth);
                addLog(`[ MERCHANT SETUP ] Mot de passe définitif configuré via le web.`);

                return res.send(`
                    <!DOCTYPE html>
                    <html lang="fr">
                    <head>
                        <meta charset="UTF-8">
                        <title>Redirection App - La Pépite Givrée</title>
                        <style>
                            @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
                            body { background: #f6f6f7; color: #202223; font-family: 'Poppins', sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; text-align: center; }
                            .box { background: #ffffff; padding: 35px; border-radius: 12px; border: 1px solid #e1e3e5; box-shadow: 0 4px 12px rgba(0,0,0,0.05); max-width: 400px; width: 100%; }
                            h1 { color: #008060; font-size: 22px; margin-top: 0; }
                            p { color: #6d7175; font-size: 14px; }
                            .btn { background: #008060; color: #ffffff; padding: 12px 20px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; width: 100%; margin-top: 15px; text-decoration: none; display: inline-block; box-sizing: border-box; font-size: 14px; }
                            .btn:hover { background: #006e52; }
                        </style>
                    </head>
                    <body>
                        <div class="box">
                            <h1>✅ Configuration Réussie !</h1>
                            <p>Votre mot de passe définitif est enregistré. Redirection automatique vers l'application...</p>
                            <a href="lapepitegivre://install-merchant?setup=success&id=${encodeURIComponent(inputId)}" class="btn">Ouvrir l'application maintenant</a>
                        </div>
                        <script>
                            setTimeout(() => {
                                window.location.href = "lapepitegivre://install-merchant?setup=success&id=${encodeURIComponent(inputId)}";
                            }, 500);
                        </script>
                    </body>
                    </html>
                `);
            }
        }
    }

    res.send(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <title>Connexion Marchand - La Pépite Givrée</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
                body { background: #f6f6f7; color: #202223; font-family: 'Poppins', sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
                .box { background: #ffffff; padding: 35px; border-radius: 12px; border: 1px solid #e1e3e5; box-shadow: 0 4px 12px rgba(0,0,0,0.05); max-width: 400px; width: 100%; text-align: center; }
                h1 { color: #008060; font-size: 22px; margin-top: 0; }
                p { color: #6d7175; font-size: 14px; }
                input { width: 100%; padding: 12px 14px; margin: 12px 0; background: #ffffff; border: 1px solid #8c9196; color: #202223; border-radius: 8px; box-sizing: border-box; font-family: 'Poppins', sans-serif; font-size: 14px; }
                .btn { background: #008060; color: #ffffff; padding: 12px 20px; border-radius: 8px; border: none; font-weight: 600; cursor: pointer; width: 100%; transition: background 0.2s; font-size: 14px; }
                .btn:hover { background: #006e52; }
            </style>
        </head>
        <body>
            <div class="box">
                <h1>🎁 Espace Marchand - Connexion</h1>
                <p>Entrez vos identifiants temporaires :</p>
                <form method="POST" action="/merchant-setup">
                    <input type="hidden" name="step" value="login">
                    <label for="setupMerchantIdInput">Identifiant Marchand (ID) :</label>
                    <input type="text" id="setupMerchantIdInput" name="merchantId" value="${merchantId}" placeholder="Identifiant Marchand (ID)" required>
                    <label for="setupCodeInput">Mot de passe temporaire :</label>
                    <input type="text" id="setupCodeInput" name="code" value="${code}" placeholder="Mot de passe temporaire" required>
                    <button type="submit" class="btn">Suivant</button>
                </form>
            </div>
        </body>
        </html>
    `);
});

// INTÉGRATION EMBARQUÉE DANS L'ADMIN SHOPIFY (Shopify Embedded App)
app.get('/shopify/app', (req, res) => {
    res.setHeader('Content-Security-Policy', "frame-ancestors https://*.myshopify.com https://admin.shopify.com;");

    const giftcards = readJson(GIFTCARDS_FILE, []);
    const payments = readJson(PAYMENTS_FILE, { totalRevenue: 0.00, subscriptionsCount: 0, donationsCount: 0 });

    res.send(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <title>La Pépite Givrée - App Admin Shopify</title>
            <style>
                body { background: #f6f6f7; color: #202223; font-family: -apple-system, BlinkMacSystemFont, "San Francisco", "Segoe UI", Roboto, sans-serif; margin: 0; padding: 20px; }
                .polaris-card { background: #ffffff; border-radius: 8px; border: 1px solid #e1e3e5; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
                h1 { font-size: 20px; font-weight: 600; color: #202223; margin-top: 0; }
                h2 { font-size: 16px; font-weight: 600; color: #202223; }
                .polaris-btn { background: #008060; color: #ffffff; border: none; padding: 10px 16px; border-radius: 4px; font-weight: 600; cursor: pointer; font-size: 14px; }
                .polaris-btn:hover { background: #006e52; }
                input, select { width: 100%; padding: 10px; border: 1px solid #8c9196; border-radius: 4px; margin-top: 6px; margin-bottom: 14px; box-sizing: border-box; }
                table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                th, td { border-bottom: 1px solid #e1e3e5; padding: 10px; text-align: left; font-size: 13px; }
                th { background: #f6f6f7; color: #5c5f62; }
                .badge { display: inline-block; padding: 3px 8px; border-radius: 12px; font-size: 11px; font-weight: bold; background: #aee9d1; color: #004c3f; }
            </style>
        </head>
        <body>
            <div class="polaris-card">
                <h1>🎁 La Pépite Givrée - Réductions & Cartes Cadeaux</h1>
                <p style="color:#6d7175; font-size:13px;">Application officielle intégrée à votre interface d'administration Shopify.</p>
            </div>

            <!-- Activation rapide -->
            <div class="polaris-card">
                <h2>Activer une Carte Cadeau (Code Réduction Fixe)</h2>
                <form onsubmit="activateCardShopify(event)">
                    <label for="sCode">Code Imprimé (Format: Aa-000-aA) :</label>
                    <input type="text" id="sCode" placeholder="ex: AB-482-XY" required>
                    <label for="sAmount">Montant de la réduction (€) :</label>
                    <input type="number" step="0.01" id="sAmount" placeholder="Montant (1 € à 500 €)" required>
                    <button type="submit" class="polaris-btn">Créer la Réduction dans Shopify</button>
                </form>
            </div>

            <!-- Liste des cartes -->
            <div class="polaris-card">
                <h2>Cartes Cadeaux Physiques Activées (${giftcards.length})</h2>
                <table>
                    <tr>
                        <th>Code Carte</th>
                        <th>Montant</th>
                        <th>Statut</th>
                        <th>Date d'activation</th>
                    </tr>
                    ${giftcards.map(g => `
                        <tr>
                            <td><strong>${g.code}</strong></td>
                            <td>${g.amount.toFixed(2)} €</td>
                            <td><span class="badge">${g.state}</span></td>
                            <td>${new Date(g.activatedAt).toLocaleDateString()}</td>
                        </tr>
                    `).join('') || '<tr><td colspan="4">Aucune carte cadeaux activée.</td></tr>'}
                </table>
            </div>

            <script>
                async function activateCardShopify(e) {
                    e.preventDefault();
                    const code = document.getElementById('sCode').value;
                    const amount = Number(document.getElementById('sAmount').value);
                    try {
                        const res = await fetch('/api/merchant/giftcard/activate', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ code: code, amount: amount, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        alert(json.message || 'Carte activée !');
                        if (json.status === 'success') location.reload();
                    } catch(err) {
                        alert('Erreur : ' + err.message);
                    }
                }
            </script>
        </body>
        </html>
    `);
});

// ROUTE HISTORIQUE DES LOGS
app.get('/logs', (req, res) => {
    res.send(`<!DOCTYPE html><html><body style="background:#0d1117;color:#58a6ff;font-family:monospace;padding:20px;"><h1>Logs Serveur (Maximum Details)</h1>${serverLogs.map(l => `<div>${l}</div>`).join('')}</body></html>`);
});

// DASHBOARD WEB ADMIN COMPLET RESTAURÉ
app.get('/', (req, res) => {
    const analytics = readJson(ANALYTICS_FILE, []);
    const payments = readJson(PAYMENTS_FILE, { totalRevenue: 0.00, subscriptionsCount: 0, donationsCount: 0 });
    const support = readJson(SUPPORT_FILE, []);
    const reviews = readJson(REVIEWS_FILE, []);
    const giftcards = readJson(GIFTCARDS_FILE, []);
    const bans = readJson(BANS_FILE, []);
    const stc = readJson(STC_FILE, {});
    const flashMsg = readJson(FLASH_MESSAGE_FILE, {});
    const adminAbuse = readJson(ADMIN_ABUSE_FILE, {});
    const live = readJson(LIVE_FILE, {});
    const pepite = readJson(PEPITE_FILE, {});
    const authData = readJson(MERCHANT_AUTH_FILE, { merchants: [] });
    const merchants = authData.merchants || [];

    const rewardsJson = JSON.stringify(adminAbuse.wheelOfFortune && adminAbuse.wheelOfFortune.rewards ? adminAbuse.wheelOfFortune.rewards : [
        { text: "🎉 -20% sur tout !", url: "https://lapepitegivree.fr/", isWinner: true },
        { text: "😢 Oups, t'as perdu !", url: "", isWinner: false },
        { text: "💎 Un bijou offert !", url: "https://lapepitegivree.fr/", isWinner: true },
        { text: "😢 Oups, retente ta chance !", url: "", isWinner: false }
    ], null, 2);

    res.send(`
        <!DOCTYPE html>
        <html lang="fr">
        <head>
            <meta charset="UTF-8">
            <title>Panel Admin - La Pépite Givrée</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Ovo&family=Poppins:wght@300;400;600;700&display=swap');
                body { background: #f6f6f7; color: #202223; font-family: 'Ovo', serif, 'Poppins', sans-serif; padding: 30px 20px; margin: 0; min-height: 100vh; position: relative; }

                /* Vagues de couleur en arrière-plan */
                .wave-bg {
                    position: fixed;
                    top: 0;
                    left: 0;
                    width: 100vw;
                    height: 100vh;
                    z-index: -1;
                    opacity: 0.18;
                    background: radial-gradient(circle at 15% 20%, #008060 0%, transparent 40%),
                                radial-gradient(circle at 85% 80%, #ff9800 0%, transparent 40%),
                                radial-gradient(circle at 50% 50%, #00bcd4 0%, transparent 50%),
                                radial-gradient(circle at 80% 20%, #9c27b0 0%, transparent 40%);
                    animation: wavePulse 12s ease infinite alternate;
                }
                @keyframes wavePulse {
                    0% { transform: scale(1); filter: hue-rotate(0deg); }
                    100% { transform: scale(1.1); filter: hue-rotate(360deg); }
                }

                .auth-wrapper { display: flex; justify-content: center; align-items: center; min-height: 80vh; }
                .container { max-width: 900px; margin: 0 auto; width: 100%; position: relative; z-index: 10; }
                .card { background: #ffffff; padding: 24px; border-radius: 12px; margin-bottom: 20px; border: 1px solid #e1e3e5; box-shadow: 0 4px 12px rgba(0,0,0,0.04); }
                h1 { color: #008060; font-size: 24px; text-align: center; margin-bottom: 6px; font-weight: 700; }
                h2 { color: #008060; font-size: 18px; margin-top: 0; font-weight: 600; }
                input, textarea, button, select { width: 100%; padding: 12px 14px; margin-top: 6px; margin-bottom: 14px; border-radius: 8px; box-sizing: border-box; font-family: 'Poppins', sans-serif; font-size: 14px; }
                input, textarea, select { background: #ffffff; border: 1px solid #8c9196; color: #202223; }
                button { background: #008060; color: #ffffff; border: none; font-weight: 600; cursor: pointer; transition: background 0.2s; }
                button:hover { background: #006e52; }
                table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                th, td { border-bottom: 1px solid #e1e3e5; padding: 12px; text-align: left; font-size: 13px; color: #202223; }
                th { background: #f6f6f7; color: #5c5f62; font-weight: 600; }
                .stat-box { display: flex; gap: 15px; margin-top: 10px; }
                .stat-card { background: #f6f6f7; flex: 1; padding: 18px; border-radius: 8px; border: 1px solid #c9ccd0; text-align: center; }
                .stat-card h3 { margin: 0; color: #008060; font-size: 22px; }
                .stat-card p { margin: 5px 0 0 0; color: #6d7175; font-size: 13px; }
                #toastBanner { display:none; position:fixed; top:20px; right:20px; background:#e3fcef; color:#007f5f; border: 1px solid #57e389; padding: 14px 24px; border-radius: 10px; z-index:99999; font-weight:600; }

                /* Espace authentification noir et blanc */
                .auth-box { max-width: 400px; width: 100%; background: #ffffff; padding: 35px; border-radius: 14px; border: 1px solid #e1e3e5; box-shadow: 0 10px 30px rgba(0,0,0,0.1); text-align: center; position: relative; z-index: 10; }
                .auth-box h2 { color: #000000; font-size: 22px; margin-top: 0; font-weight: 700; }
                .auth-box input { width: 100%; padding: 12px 14px; margin: 8px 0 16px 0; border-radius: 8px; box-sizing: border-box; font-family: 'Poppins', sans-serif; font-size: 14px; background: #ffffff; border: 1px solid #8c9196; color: #202223; }
                .auth-box button { width: 100%; background: #000000; color: #ffffff; padding: 12px; border-radius: 8px; border: none; font-weight: 600; font-size: 14px; cursor: pointer; transition: background 0.2s; }
                .auth-box button:hover { background: #333333; }
            </style>
        </head>
        <body>
            <div class="wave-bg"></div>

            <div class="auth-wrapper">
                <!-- ÉTAPE 1 : Connexion Serveur -->
                <div id="authScreenServer" class="auth-box" style="display: none;">
                    <h2>🔒 Étape 1 : Accès Serveur</h2>
                    <p style="color: #6d7175; font-size: 13px;">Entrez les identifiants de connexion du serveur</p>
                    <input type="text" id="srvId" placeholder="Identifiant serveur">
                    <input type="password" id="srvPwd" placeholder="Mot de passe serveur">
                    <button onclick="checkServerAuth()">Valider l'accès</button>
                    <p id="srvErr" style="color: #d82c0d; font-size: 12px; margin-top: 10px; display: none;">Identifiant ou mot de passe serveur incorrect.</p>
                </div>

                <!-- ÉTAPE 2 : Connexion Administrateur -->
                <div id="authScreenAdmin" class="auth-box" style="display: none;">
                    <h2>👤 Étape 2 : Connexion Admin</h2>
                    <p style="color: #6d7175; font-size: 13px;">Connectez-vous avec votre compte administrateur (Perline ou Noahm)</p>
                    <input type="text" id="admId" placeholder="Identifiant admin (admprl / admnhm)">
                    <input type="password" id="admPwd" placeholder="Mot de passe admin">
                    <button onclick="checkAdminAuth()">Connexion Administrateur</button>
                    <p id="admErr" style="color: #d82c0d; font-size: 12px; margin-top: 10px; display: none;">Identifiant ou mot de passe admin incorrect.</p>
                </div>
            </div>

            <!-- PANNEAU ADMINISTRATEUR COMPLET -->
            <div id="adminPanelMain" style="display: none;" class="container">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h1 style="margin: 0;">💎 Panel Administrateur - La Pépite Givrée</h1>
                    <button onclick="logoutAdmin()" style="background: #d82c0d; width: auto; padding: 10px 18px; font-size: 12px;">Déconnexion</button>
                </div>
                <p><a href="/logs" style="color:#008060; font-weight: 600;">Voir les logs serveur en direct (Max Details)</a></p>

                <div id="toastBanner">Action effectuée avec succès !</div>

                <!-- ⚙️ Gestion des Comptes Marchands (Saisie, Recherche, Réinitialisation, Suppression) -->
                <div class="card" style="border-color:#008060;">
                    <h2>🔑 Gestion des Comptes Marchands (${merchants.length})</h2>
                    <label for="merchantNameInput">Nom et Prénom du Nouveaux Marchand :</label>
                    <input type="text" id="merchantNameInput" placeholder="ex: Jean Dupont (Génère l'ID : jean.dupont)">
                    <button type="button" onclick="generateMerchantPdfCard()" style="background:#008060;color:#fff;padding:12px;font-weight:600;border-radius:8px;border:none;cursor:pointer;width:100%;margin-top:10px;">Générer la Carte PDF (QR Code)</button>
                    <p id="merchantLinkResult" style="margin-top:10px;color:#008060;font-family:monospace;word-break:break-all;"></p>

                    <hr style="border-color:#e1e3e5;margin:20px 0;">

                    <h3>📋 Liste des Comptes Marchands Enregistrés</h3>
                    <label for="merchantSearchInput">Rechercher un compte marchand :</label>
                    <input type="text" id="merchantSearchInput" placeholder="🔍 Filtrer par ID marchand..." onkeyup="filterMerchantsList()" style="margin-bottom:12px;">

                    <div style="margin-bottom:10px;">
                        <button type="button" onclick="deleteSelectedMerchants()" style="background:#d82c0d;color:#fff;padding:8px 12px;font-size:12px;width:auto;display:inline-block;">🗑️ Supprimer les comptes sélectionnés</button>
                    </div>

                    <table id="merchantsTable">
                        <tr>
                            <th style="width:30px;"><input type="checkbox" id="selectAllMerchantsCb" onchange="toggleSelectAllMerchants(this)"></th>
                            <th>Identifiant (ID)</th>
                            <th>Code Temp / Actuel</th>
                            <th>Statut</th>
                            <th>Actions</th>
                        </tr>
                        ${merchants.map(m => {
                            const isDel = m.status === 'deleted';
                            return `
                            <tr class="merchant-row" data-search="${m.merchantId.toLowerCase()}">
                                <td><input type="checkbox" class="merchant-cb" value="${m.merchantId}"></td>
                                <td><strong>${m.merchantId}</strong></td>
                                <td><code>${m.tempCode || m.currentCode || 'LPM123'}</code></td>
                                <td style="color:${isDel ? '#d82c0d' : '#008060'};font-weight:bold;">${isDel ? 'Supprimé' : 'Actif'}</td>
                                <td>
                                    <button type="button" onclick="resetMerchantPwd('${m.merchantId}')" style="background:#008060;color:#fff;padding:4px 8px;font-size:11px;margin-right:4px;">🔄 Réinit. Mdp</button>
                                    ${!isDel ? `<button type="button" onclick="deleteSingleMerchant('${m.merchantId}')" style="background:#d82c0d;color:#fff;padding:4px 8px;font-size:11px;">🗑️ Supprimer</button>` : ''}
                                </td>
                            </tr>
                            `;
                        }).join('') || '<tr><td colspan="5" style="text-align:center;">Aucun compte marchand enregistré.</td></tr>'}
                    </table>
                </div>

                <!-- Espace Marchand : Cartes Cadeaux -->
                <div class="card">
                    <h2>🎁 Espace Marchand - Cartes Cadeaux physiques (${giftcards.length})</h2>
                    <form onsubmit="postActivateCard(event)" style="margin-bottom:15px;">
                        <h3>Activer une nouvelle carte (Format: Aa-000-aA)</h3>
                        <label for="gcCode">Code Carte (Format: Aa-000-aA) :</label>
                        <input type="text" id="gcCode" placeholder="Code Carte (ex: AB-482-XY)" required>
                        <label for="gcAmount">Montant de la réduction (€) :</label>
                        <input type="number" step="0.01" id="gcAmount" placeholder="Montant (1 € à 500 €)" required>
                        <button type="submit">Activer la Carte Cadeau (Shopify)</button>
                    </form>

                    <table>
                        <tr>
                            <th>Code Carte</th>
                            <th>Montant</th>
                            <th>Statut</th>
                            <th>Date d'activation</th>
                        </tr>
                        ${giftcards.map(g => `
                            <tr>
                                <td><strong>${g.code}</strong></td>
                                <td>${g.amount.toFixed(2)} €</td>
                                <td style="color:#008060;font-weight:bold;">${g.state}</td>
                                <td>${new Date(g.activatedAt).toLocaleDateString()}</td>
                            </tr>
                        `).join('') || '<tr><td colspan="4">Aucune carte activée.</td></tr>'}
                    </table>
                </div>

                <!-- 1. Statistiques de Paiements -->
                <div class="card">
                    <h2>💰 Statistiques de Paiements (In-App & Dons)</h2>
                    <div class="stat-box">
                        <div class="stat-card">
                            <h3>${payments.totalRevenue.toFixed(2)} €</h3>
                            <p>Revenus Totaux</p>
                        </div>
                        <div class="stat-card">
                            <h3>${payments.subscriptionsCount}</h3>
                            <p>Abonnements 3€/an</p>
                        </div>
                        <div class="stat-card">
                            <h3>${payments.donationsCount}</h3>
                            <p>Dons Reçus</p>
                        </div>
                    </div>
                </div>

                <!-- 2. Statistiques Utilisateurs (Avec recherche & Ban/Unban & Dissociation) -->
                <div class="card">
                    <h2>👥 Statistiques & Activité Utilisateurs (${analytics.length})</h2>
                    <label for="userSearchInput">Rechercher un utilisateur :</label>
                    <input type="text" id="userSearchInput" placeholder="🔍 Rechercher un utilisateur par ID ou email..." onkeyup="filterUsers()" style="margin-bottom:12px;">
                    <table id="usersTable">
                        <tr>
                            <th>ID App / Email</th>
                            <th>Dernière Page</th>
                            <th>Visites</th>
                            <th>Actions (Dissocier / Bannir)</th>
                        </tr>
                        ${analytics.map(a => {
                            const isBanned = bans.some(b => b.userId === a.userId || (a.androidId && b.androidId === a.androidId) || (a.ip && b.ip === a.ip));
                            return `
                            <tr class="user-row" data-search="${a.userId.toLowerCase()} ${a.email.toLowerCase()}">
                                <td>
                                    <strong>${a.userId}</strong> ${isBanned ? '<span style="color:#d82c0d;font-weight:bold;">[BANNI]</span>' : ''}<br>
                                    <span style="color:#6d7175;font-size:11px;">${a.email}</span>
                                </td>
                                <td>${a.page}</td>
                                <td>${a.visits}</td>
                                <td>
                                    ${a.email !== 'Non connecté' ? `<button type="button" onclick="dissociateEmail('${a.userId}')" style="background:#008060;color:#fff;padding:6px 10px;font-size:11px;margin-right:4px;">Dissocier E-mail</button>` : ''}
                                    ${isBanned ? `
                                        <button type="button" onclick="unbanUser('${a.userId}')" style="background:#008060;color:#fff;padding:6px 10px;font-size:11px;">Débannir</button>
                                    ` : `
                                        <button type="button" onclick="banUserModal('${a.userId}', 'temp')" style="background:#e09b13;color:#fff;padding:6px 10px;font-size:11px;margin-right:4px;">Ban Temp</button>
                                        <button type="button" onclick="banUserModal('${a.userId}', 'permanent')" style="background:#d82c0d;color:#fff;padding:6px 10px;font-size:11px;">Ban Définitif</button>
                                    `}
                                </td>
                            </tr>
                            `;
                        }).join('') || '<tr><td colspan="4" style="text-align:center;">Aucune activité enregistrée.</td></tr>'}
                    </table>
                </div>

                <!-- 3. Statut & Version -->
                <div class="card">
                    <h2>Statut & Version App (stc.json)</h2>
                    <form onsubmit="postData(event, '/api/stc', {code: this.code.value, statue: this.statue.value})">
                        <label for="stcCodeInput">Code App (Version ID) :</label>
                        <input type="text" id="stcCodeInput" name="code" value="${stc.code || '4684'}">
                        <label for="stcStatueInput">Statut (live / maintenance / 1 / 2) :</label>
                        <input type="text" id="stcStatueInput" name="statue" value="${stc.statue || 'live'}">
                        <button type="submit">Enregistrer le Statut</button>
                    </form>
                </div>

                <!-- 4. Message Flash Admin au milieu de l'écran -->
                <div class="card">
                    <h2>💬 Message Flash Admin (Pop-up Milieu d'écran)</h2>
                    <form onsubmit="postData(event, '/api/flash-message', {active: this.active.checked, adminName: this.adminName.value, message: this.message.value})">
                        <label><input type="checkbox" name="active" ${flashMsg.active ? 'checked' : ''}> Activer l'affichage du Message Flash</label>
                        <label for="flashAdminNameInput">Nom de l'administrateur :</label>
                        <input type="text" id="flashAdminNameInput" name="adminName" value="${flashMsg.adminName || 'Nono'}" placeholder="Nom de l'administrateur (ex: Nono / Perline)" required>
                        <label for="flashMessageInput">Message Flash :</label>
                        <textarea id="flashMessageInput" name="message" placeholder="Votre message flash..." required>${flashMsg.message || ''}</textarea>
                        <button type="submit">Diffuser au Milieu de l'Écran</button>
                    </form>
                </div>

                <!-- 5. Notifications Push -->
                <div class="card">
                    <h2>1. Envoyer une Notification Push</h2>
                    <form onsubmit="postData(event, '/notification.php', {title: this.title.value, message: this.message.value, url: this.url.value})">
                        <label for="notifTitleInput">Titre de la notification :</label>
                        <input type="text" id="notifTitleInput" name="title" value="" placeholder="Titre de la notification" required>
                        <label for="notifMessageInput">Message de la notification :</label>
                        <textarea id="notifMessageInput" name="message" placeholder="Message de la notification" required></textarea>
                        <label for="notifUrlInput">Lien URL de redirection :</label>
                        <input type="text" id="notifUrlInput" name="url" value="" placeholder="Lien URL de redirection">
                        <button type="submit">Publier la Notification</button>
                    </form>
                </div>

                <!-- 6. Pépite du jour -->
                <div class="card">
                    <h2>2. Configurer La Pépite du Jour</h2>
                    <form onsubmit="postData(event, '/api/pepite-du-jour', {title: this.title.value, description: this.description.value, url: this.url.value})">
                        <label for="pepiteTitleInput">Titre :</label>
                        <input type="text" id="pepiteTitleInput" name="title" value="${pepite.title || ''}" placeholder="Titre">
                        <label for="pepiteDescInput">Description :</label>
                        <textarea id="pepiteDescInput" name="description" placeholder="Description">${pepite.description || ''}</textarea>
                        <label for="pepiteUrlInput">Lien URL :</label>
                        <input type="text" id="pepiteUrlInput" name="url" value="${pepite.url || ''}" placeholder="Lien URL">
                        <button type="submit">Mettre à jour la Pépite</button>
                    </form>
                </div>

                <!-- 7. Lancements Givrés -->
                <div class="card">
                    <h2>3. Lancements Givrés (Minuteur Collection)</h2>
                    <form onsubmit="postData(event, '/api/secret-launches', {title: this.title.value, description: this.description.value, url: this.url.value, timerHours: Number(this.timerHours.value)})">
                        <label for="launchTitleInput">Nom de la collection :</label>
                        <input type="text" id="launchTitleInput" name="title" placeholder="Nom de la collection" required>
                        <label for="launchDescInput">Description :</label>
                        <textarea id="launchDescInput" name="description" placeholder="Description"></textarea>
                        <label for="launchUrlInput">Lien URL :</label>
                        <input type="text" id="launchUrlInput" name="url" placeholder="Lien URL de redirection">
                        <label for="launchTimerInput">Minuteur (heures) :</label>
                        <input type="number" id="launchTimerInput" name="timerHours" value="24" required>
                        <button type="submit">Programmer le Lancement Givré</button>
                    </form>
                </div>

                <!-- 8. Live Stream -->
                <div class="card">
                    <h2>4. Gestion des Lives du Créateur</h2>
                    <form onsubmit="postData(event, '/api/live', {isLive: this.isLive.checked, title: this.title.value, url: this.url.value})">
                        <label><input type="checkbox" name="isLive" ${live.isLive ? 'checked' : ''}> Activer le Live (Envoie une notif auto)</label>
                        <label for="liveTitleInput">Titre du live :</label>
                        <input type="text" id="liveTitleInput" name="title" value="${live.title || ''}" placeholder="Titre du live">
                        <label for="liveUrlInput">URL du live :</label>
                        <input type="text" id="liveUrlInput" name="url" value="${live.url || ''}" placeholder="URL du live">
                        <button type="submit">Enregistrer le Live</button>
                    </form>
                </div>

                <!-- 9. Mode Admin Abusé & Oiia Cat -->
                <div class="card">
                    <h2>5. Mode Admin Abusé &amp; Oiia Cat Transparent</h2>
                    <form onsubmit="event.preventDefault();
                        const rewards = JSON.parse(document.getElementById('rewardsJson').value);
                        postData(event, '/api/admin-abuse', {
                            eventTitle: this.eventTitle.value,
                            music: { enabled: this.musicEnabled.checked, durationMinutes: Number(this.musicDuration.value) },
                            crabRave: { enabled: this.crabEnabled.checked, durationMinutes: Number(this.crabDuration.value) },
                            strangerThings: { enabled: this.stEnabled.checked, durationMinutes: Number(this.stDuration.value) },
                            nyan: { enabled: this.nyanEnabled.checked, durationMinutes: Number(this.nyanDuration.value) },
                            oiia: { enabled: this.oiiaEnabled.checked, durationMinutes: Number(this.oiiaDuration.value) },
                            wheelOfFortune: { enabled: this.wheelEnabled.checked, durationMinutes: Number(this.wheelDuration.value), rewards: rewards }
                        });">

                        <label for="eventTitleInput">Nom de l'événement :</label>
                        <input type="text" id="eventTitleInput" name="eventTitle" value="${adminAbuse.eventTitle || ''}" placeholder="Nom de l'événement">

                        <hr style="border-color:#e1e3e5;margin:15px 0;">

                        <h3>🎵 Musique : A mi gatito</h3>
                        <label><input type="checkbox" name="musicEnabled" ${adminAbuse.music && adminAbuse.music.enabled ? 'checked' : ''}> Activer la musique A mi gatito</label>
                        <label for="musicDurationInput">Durée (minutes) :</label>
                        <input type="number" id="musicDurationInput" name="musicDuration" value="${adminAbuse.music && adminAbuse.music.durationMinutes ? adminAbuse.music.durationMinutes : 0}">

                        <hr style="border-color:#e1e3e5;margin:15px 0;">

                        <h3>🦀 Mode Crab Rave (Noisetorm)</h3>
                        <label><input type="checkbox" name="crabEnabled" ${adminAbuse.crabRave && adminAbuse.crabRave.enabled ? 'checked' : ''}> Activer Crab Rave</label>
                        <label for="crabDurationInput">Durée (minutes) :</label>
                        <input type="number" id="crabDurationInput" name="crabDuration" value="${adminAbuse.crabRave && adminAbuse.crabRave.durationMinutes ? adminAbuse.crabRave.durationMinutes : 0}">

                        <hr style="border-color:#e1e3e5;margin:15px 0;">

                        <h3>🌌 Mode Stranger Things 4D</h3>
                        <label><input type="checkbox" name="stEnabled" ${adminAbuse.strangerThings && adminAbuse.strangerThings.enabled ? 'checked' : ''}> Activer Stranger Things 4D</label>
                        <label for="stDurationInput">Durée (minutes) :</label>
                        <input type="number" id="stDurationInput" name="stDuration" value="${adminAbuse.stDuration || 0}">

                        <hr style="border-color:#e1e3e5;margin:15px 0;">

                        <h3>🐱 Mode Nyan Cat 3D Overlay</h3>
                        <label><input type="checkbox" name="nyanEnabled" ${adminAbuse.nyan && adminAbuse.nyan.enabled ? 'checked' : ''}> Activer Nyan Cat 3D</label>
                        <label for="nyanDurationInput">Durée (minutes) :</label>
                        <input type="number" id="nyanDurationInput" name="nyanDuration" value="${adminAbuse.nyan && adminAbuse.nyan.durationMinutes ? adminAbuse.nyan.durationMinutes : 0}">

                        <hr style="border-color:#e1e3e5;margin:15px 0;">

                        <h3>🐱🎤 Mode Oiia Cat (Spinning Cat Green Screen Transparent)</h3>
                        <label><input type="checkbox" name="oiiaEnabled" ${adminAbuse.oiia && adminAbuse.oiia.enabled ? 'checked' : ''}> Activer Oiia Cat Transparent</label>
                        <label for="oiiaDurationInput">Durée (minutes) :</label>
                        <input type="number" id="oiiaDurationInput" name="oiiaDuration" value="${adminAbuse.oiia && adminAbuse.oiia.durationMinutes ? adminAbuse.oiia.durationMinutes : 0}">

                        <hr style="border-color:#e1e3e5;margin:15px 0;">

                        <h3>🎡 Roue de la chance</h3>
                        <label><input type="checkbox" name="wheelEnabled" ${adminAbuse.wheelOfFortune && adminAbuse.wheelOfFortune.enabled ? 'checked' : ''}> Activer la Roue de la chance</label>
                        <label for="wheelDurationInput">Durée (minutes) :</label>
                        <input type="number" id="wheelDurationInput" name="wheelDuration" value="${adminAbuse.wheelOfFortune && adminAbuse.wheelOfFortune.durationMinutes ? adminAbuse.wheelOfFortune.durationMinutes : 0}">

                        <label for="rewardsJson">Configuration JSON des cases :</label>
                        <textarea id="rewardsJson" rows="5">${rewardsJson}</textarea>

                        <div class="preview-box" style="background:#f6f6f7;padding:12px;border-radius:8px;margin-bottom:14px;">
                            <strong>Aperçu :</strong>
                            <div id="wheelPreview" style="margin-top:6px;font-size:13px;color:#008060;"></div>
                        </div>

                        <div style="display:flex; gap:10px; margin-top:15px;">
                            <button type="submit" style="background:#008060;color:#fff;flex:1;">Lancer les Événements</button>
                            <button type="button" onclick="stopAllEvents()" style="background:#d82c0d;color:#fff;flex:1;">Arrêter les Événements</button>
                        </div>
                    </form>
                </div>

                <!-- 1. Statistiques de Paiements -->
                <div class="card">
                    <h2>💰 Statistiques de Paiements (In-App & Dons)</h2>
                    <div class="stat-box">
                        <div class="stat-card">
                            <h3>${payments.totalRevenue.toFixed(2)} €</h3>
                            <p>Revenus Totaux</p>
                        </div>
                        <div class="stat-card">
                            <h3>${payments.subscriptionsCount}</h3>
                            <p>Abonnements 3€/an</p>
                        </div>
                        <div class="stat-card">
                            <h3>${payments.donationsCount}</h3>
                            <p>Dons Reçus</p>
                        </div>
                    </div>
                </div>

                <!-- 2. Statistiques Utilisateurs (Avec recherche & Ban/Unban & Dissociation) -->
                <div class="card">
                    <h2>👥 Statistiques & Activité Utilisateurs (${analytics.length})</h2>
                    <label for="userSearchInput">Rechercher un utilisateur :</label>
                    <input type="text" id="userSearchInput" placeholder="🔍 Rechercher un utilisateur par ID ou email..." onkeyup="filterUsers()" style="margin-bottom:12px;">
                    <table id="usersTable">
                        <tr>
                            <th>ID App / Email</th>
                            <th>Dernière Page</th>
                            <th>Visites</th>
                            <th>Actions (Dissocier / Bannir)</th>
                        </tr>
                        ${analytics.map(a => {
                            const isBanned = bans.some(b => b.userId === a.userId || (a.androidId && b.androidId === a.androidId) || (a.ip && b.ip === a.ip));
                            return `
                            <tr class="user-row" data-search="${a.userId.toLowerCase()} ${a.email.toLowerCase()}">
                                <td>
                                    <strong>${a.userId}</strong> ${isBanned ? '<span style="color:#ff1744;font-weight:bold;">[BANNI]</span>' : ''}<br>
                                    <span style="color:#aaa;font-size:11px;">${a.email}</span>
                                </td>
                                <td>${a.page}</td>
                                <td>${a.visits}</td>
                                <td>
                                    ${a.email !== 'Non connecté' ? `<button type="button" onclick="dissociateEmail('${a.userId}')" style="background:#00bcd4;color:#000;padding:4px 8px;font-size:11px;margin-right:4px;">Dissocier E-mail</button>` : ''}
                                    ${isBanned ? `
                                        <button type="button" onclick="unbanUser('${a.userId}')" style="background:#4caf50;color:#fff;padding:4px 8px;font-size:11px;">Débannir</button>
                                    ` : `
                                        <button type="button" onclick="banUserModal('${a.userId}', 'temp')" style="background:#ff9800;color:#000;padding:4px 8px;font-size:11px;margin-right:4px;">Ban Temp</button>
                                        <button type="button" onclick="banUserModal('${a.userId}', 'permanent')" style="background:#f44336;color:#fff;padding:4px 8px;font-size:11px;">Ban Définitif</button>
                                    `}
                                </td>
                            </tr>
                            `;
                        }).join('') || '<tr><td colspan="4" style="text-align:center;">Aucune activité enregistrée.</td></tr>'}
                    </table>
                </div>

                <!-- 3. Statut & Version -->
                <div class="card">
                    <h2>Statut & Version App (stc.json)</h2>
                    <form onsubmit="postData(event, '/api/stc', {code: this.code.value, statue: this.statue.value})">
                        <label for="stcCodeInput">Code App (Version ID) :</label>
                        <input type="text" id="stcCodeInput" name="code" value="${stc.code || '4684'}">
                        <label for="stcStatueInput">Statut (live / maintenance / 1 / 2) :</label>
                        <input type="text" id="stcStatueInput" name="statue" value="${stc.statue || 'live'}">
                        <button type="submit" style="background:#00bcd4;color:#000;margin-top:10px;">Enregistrer le Statut</button>
                    </form>
                </div>

                <!-- 4. Message Flash Admin au milieu de l'écran -->
                <div class="card">
                    <h2>💬 Message Flash Admin (Pop-up Milieu d'écran)</h2>
                    <form onsubmit="postData(event, '/api/flash-message', {active: this.active.checked, adminName: this.adminName.value, message: this.message.value})">
                        <label><input type="checkbox" name="active" ${flashMsg.active ? 'checked' : ''}> Activer l'affichage du Message Flash</label>
                        <label for="flashAdminNameInput">Nom de l'administrateur :</label>
                        <input type="text" id="flashAdminNameInput" name="adminName" value="${flashMsg.adminName || 'Nono'}" placeholder="Nom de l'administrateur (ex: Nono / Perline)" required>
                        <label for="flashMessageInput">Message Flash :</label>
                        <textarea id="flashMessageInput" name="message" placeholder="Votre message flash..." required>${flashMsg.message || ''}</textarea>
                        <button type="submit" style="background:#00E676;color:#000;margin-top:10px;">Diffuser au Milieu de l'Écran</button>
                    </form>
                </div>

                <!-- 5. Notifications Push -->
                <div class="card">
                    <h2>1. Envoyer une Notification Push</h2>
                    <form onsubmit="postData(event, '/notification.php', {title: this.title.value, message: this.message.value, url: this.url.value})">
                        <label for="notifTitleInput">Titre de la notification :</label>
                        <input type="text" id="notifTitleInput" name="title" value="" placeholder="Titre de la notification" required>
                        <label for="notifMessageInput">Message de la notification :</label>
                        <textarea id="notifMessageInput" name="message" placeholder="Message de la notification" required></textarea>
                        <label for="notifUrlInput">Lien URL de redirection :</label>
                        <input type="text" id="notifUrlInput" name="url" value="" placeholder="Lien URL de redirection">
                        <button type="submit">Publier la Notification</button>
                    </form>
                </div>

                <!-- 6. Pépite du jour -->
                <div class="card">
                    <h2>2. Configurer La Pépite du Jour</h2>
                    <form onsubmit="postData(event, '/api/pepite-du-jour', {title: this.title.value, description: this.description.value, url: this.url.value})">
                        <label for="pepiteTitleInput">Titre :</label>
                        <input type="text" id="pepiteTitleInput" name="title" value="${pepite.title || ''}" placeholder="Titre">
                        <label for="pepiteDescInput">Description :</label>
                        <textarea id="pepiteDescInput" name="description" placeholder="Description">${pepite.description || ''}</textarea>
                        <label for="pepiteUrlInput">Lien URL :</label>
                        <input type="text" id="pepiteUrlInput" name="url" value="${pepite.url || ''}" placeholder="Lien URL">
                        <button type="submit" style="background:#E91E63;color:#fff;">Mettre à jour la Pépite</button>
                    </form>
                </div>

                <!-- 7. Lancements Givrés -->
                <div class="card">
                    <h2>3. Lancements Givrés (Minuteur Collection)</h2>
                    <form onsubmit="postData(event, '/api/secret-launches', {title: this.title.value, description: this.description.value, url: this.url.value, timerHours: Number(this.timerHours.value)})">
                        <label for="launchTitleInput">Nom de la collection :</label>
                        <input type="text" id="launchTitleInput" name="title" placeholder="Nom de la collection" required>
                        <label for="launchDescInput">Description :</label>
                        <textarea id="launchDescInput" name="description" placeholder="Description"></textarea>
                        <label for="launchUrlInput">Lien URL :</label>
                        <input type="text" id="launchUrlInput" name="url" placeholder="Lien URL de redirection">
                        <label for="launchTimerInput">Minuteur (heures) :</label>
                        <input type="number" id="launchTimerInput" name="timerHours" value="24" required>
                        <button type="submit" style="background:#9C27B0;color:#fff;margin-top:10px;">Programmer le Lancement Givré</button>
                    </form>
                </div>

                <!-- 8. Live Stream -->
                <div class="card">
                    <h2>4. Gestion des Lives du Créateur</h2>
                    <form onsubmit="postData(event, '/api/live', {isLive: this.isLive.checked, title: this.title.value, url: this.url.value})">
                        <label><input type="checkbox" name="isLive" ${live.isLive ? 'checked' : ''}> Activer le Live (Envoie une notif auto)</label>
                        <label for="liveTitleInput">Titre du live :</label>
                        <input type="text" id="liveTitleInput" name="title" value="${live.title || ''}" placeholder="Titre du live">
                        <label for="liveUrlInput">URL du live :</label>
                        <input type="text" id="liveUrlInput" name="url" value="${live.url || ''}" placeholder="URL du live">
                        <button type="submit" style="background:#4CAF50;color:#fff;margin-top:10px;">Enregistrer le Live</button>
                    </form>
                </div>

                <!-- 9. Mode Admin Abusé & Oiia Cat -->
                <div class="card">
                    <h2>5. Mode Admin Abusé &amp; Oiia Cat Transparent</h2>
                    <form onsubmit="event.preventDefault();
                        const rewards = JSON.parse(document.getElementById('rewardsJson').value);
                        postData(event, '/api/admin-abuse', {
                            eventTitle: this.eventTitle.value,
                            music: { enabled: this.musicEnabled.checked, durationMinutes: Number(this.musicDuration.value) },
                            crabRave: { enabled: this.crabEnabled.checked, durationMinutes: Number(this.crabDuration.value) },
                            strangerThings: { enabled: this.stEnabled.checked, durationMinutes: Number(this.stDuration.value) },
                            nyan: { enabled: this.nyanEnabled.checked, durationMinutes: Number(this.nyanDuration.value) },
                            oiia: { enabled: this.oiiaEnabled.checked, durationMinutes: Number(this.oiiaDuration.value) },
                            wheelOfFortune: { enabled: this.wheelEnabled.checked, durationMinutes: Number(this.wheelDuration.value), rewards: rewards }
                        });">

                        <label for="eventTitleInput">Nom de l'événement :</label>
                        <input type="text" id="eventTitleInput" name="eventTitle" value="${adminAbuse.eventTitle || ''}" placeholder="Nom de l'événement">

                        <hr style="border-color:#444;margin:15px 0;">

                        <h3>🎵 Musique : A mi gatito</h3>
                        <label><input type="checkbox" name="musicEnabled" ${adminAbuse.music && adminAbuse.music.enabled ? 'checked' : ''}> Activer la musique A mi gatito</label>
                        <label for="musicDurationInput">Durée (minutes) :</label>
                        <input type="number" id="musicDurationInput" name="musicDuration" value="${adminAbuse.music && adminAbuse.music.durationMinutes ? adminAbuse.music.durationMinutes : 0}">

                        <hr style="border-color:#444;margin:15px 0;">

                        <h3>🦀 Mode Crab Rave (Noisetorm)</h3>
                        <label><input type="checkbox" name="crabEnabled" ${adminAbuse.crabRave && adminAbuse.crabRave.enabled ? 'checked' : ''}> Activer Crab Rave</label>
                        <label for="crabDurationInput">Durée (minutes) :</label>
                        <input type="number" id="crabDurationInput" name="crabDuration" value="${adminAbuse.crabRave && adminAbuse.crabRave.durationMinutes ? adminAbuse.crabRave.durationMinutes : 0}">

                        <hr style="border-color:#444;margin:15px 0;">

                        <h3>🌌 Mode Stranger Things 4D</h3>
                        <label><input type="checkbox" name="stEnabled" ${adminAbuse.strangerThings && adminAbuse.strangerThings.enabled ? 'checked' : ''}> Activer Stranger Things 4D</label>
                        <label for="stDurationInput">Durée (minutes) :</label>
                        <input type="number" id="stDurationInput" name="stDuration" value="${adminAbuse.stDuration || 0}">

                        <hr style="border-color:#444;margin:15px 0;">

                        <h3>🐱 Mode Nyan Cat 3D Overlay</h3>
                        <label><input type="checkbox" name="nyanEnabled" ${adminAbuse.nyan && adminAbuse.nyan.enabled ? 'checked' : ''}> Activer Nyan Cat 3D</label>
                        <label for="nyanDurationInput">Durée (minutes) :</label>
                        <input type="number" id="nyanDurationInput" name="nyanDuration" value="${adminAbuse.nyan && adminAbuse.nyan.durationMinutes ? adminAbuse.nyan.durationMinutes : 0}">

                        <hr style="border-color:#444;margin:15px 0;">

                        <h3>🐱🎤 Mode Oiia Cat (Spinning Cat Green Screen Transparent)</h3>
                        <label><input type="checkbox" name="oiiaEnabled" ${adminAbuse.oiia && adminAbuse.oiia.enabled ? 'checked' : ''}> Activer Oiia Cat Transparent</label>
                        <label for="oiiaDurationInput">Durée (minutes) :</label>
                        <input type="number" id="oiiaDurationInput" name="oiiaDuration" value="${adminAbuse.oiia && adminAbuse.oiia.durationMinutes ? adminAbuse.oiia.durationMinutes : 0}">

                        <hr style="border-color:#444;margin:15px 0;">

                        <h3>🎡 Roue de la chance</h3>
                        <label><input type="checkbox" name="wheelEnabled" ${adminAbuse.wheelOfFortune && adminAbuse.wheelOfFortune.enabled ? 'checked' : ''}> Activer la Roue de la chance</label>
                        <label for="wheelDurationInput">Durée (minutes) :</label>
                        <input type="number" id="wheelDurationInput" name="wheelDuration" value="${adminAbuse.wheelOfFortune && adminAbuse.wheelOfFortune.durationMinutes ? adminAbuse.wheelOfFortune.durationMinutes : 0}">

                        <label for="rewardsJson">Configuration JSON des cases :</label>
                        <textarea id="rewardsJson" rows="5">${rewardsJson}</textarea>

                        <div class="preview-box">
                            <strong>Aperçu :</strong>
                            <div id="wheelPreview" style="margin-top:6px;font-size:13px;color:#81d4fa;"></div>
                        </div>

                        <div style="display:flex; gap:10px; margin-top:15px;">
                            <button type="submit" style="background:#FFEB3B;color:#000;flex:1;">Lancer les Événements</button>
                            <button type="button" onclick="stopAllEvents()" style="background:#f44336;color:#fff;flex:1;">Arrêter les Événements</button>
                        </div>
                    </form>
                </div>

                <!-- 10. Avis & Suggestions Utilisateurs -->
                <div class="card">
                    <h2>⭐ Avis &amp; Suggestions Utilisateurs (${reviews.length})</h2>
                    ${reviews.map(r => `
                        <div class="ticket">
                            <strong>${r.name}</strong> - ${r.rating} ⭐<br>
                            <p style="margin:6px 0;color:#fff;">${r.comment}</p>
                            <button type="button" onclick="deleteReview(${r.id})" style="background:#f44336;color:#fff;padding:4px 8px;font-size:11px;margin-top:6px;">Supprimer l'avis</button>
                        </div>
                    `).join('') || '<p>Aucun avis ou suggestion pour le moment.</p>'}
                </div>

                <!-- 11. Support & Réponses Admin -->
                <div class="card">
                    <h2>6. Messages Support Client & Réponses (${support.length})</h2>
                    ${support.map(s => `
                        <div class="ticket">
                            <strong>Ticket #${s.id}</strong> - <strong>${s.name}</strong> (${s.email})<br>
                            <p style="margin:6px 0;color:#fff;">${s.message}</p>
                            ${s.reply ? `<p style="color:#81c784;margin:6px 0;padding:6px;background:#0d1117;border-radius:4px;"><strong>Réponse Admin:</strong> ${s.reply}</p>` : ''}
                            <form onsubmit="event.preventDefault(); postReply(${s.id}, this.reply.value);" style="margin-top:8px;">
                                <label for="reply_${s.id}">Écrire une réponse au client :</label>
                                <input type="text" id="reply_${s.id}" name="reply" placeholder="Écrire une réponse au client..." required>
                                <button type="submit" style="background:#2196f3;color:#fff;margin-top:6px;padding:6px;">Envoyer la réponse au client</button>
                            </form>
                        </div>
                    `).join('') || '<p>Aucun message de support.</p>'}
                </div>
            </div>

            <script>
                function checkServerAuth() {
                    const id = document.getElementById('srvId').value.trim();
                    const pwd = document.getElementById('srvPwd').value.trim();
                    if (id === 'lpgaccesadmin' && pwd === 'lpgserveracces1515') {
                        localStorage.setItem('lpg_server_auth', 'true');
                        evaluateAuth();
                    } else {
                        document.getElementById('srvErr').style.display = 'block';
                    }
                }

                function checkAdminAuth() {
                    const id = document.getElementById('admId').value.trim();
                    const pwd = document.getElementById('admPwd').value.trim();
                    const validPerline = (id === 'admprl' && pwd === '@prl69');
                    const validNoah = (id === 'admnhm' && pwd === 'Majoly.7473');

                    if (validPerline || validNoah) {
                        localStorage.setItem('lpg_admin_auth', 'true');
                        localStorage.setItem('lpg_admin_user', id);
                        evaluateAuth();
                    } else {
                        document.getElementById('admErr').style.display = 'block';
                    }
                }

                function logoutAdmin() {
                    localStorage.removeItem('lpg_server_auth');
                    localStorage.removeItem('lpg_admin_auth');
                    localStorage.removeItem('lpg_admin_user');
                    evaluateAuth();
                }

                function evaluateAuth() {
                    const srvAuth = localStorage.getItem('lpg_server_auth') === 'true';
                    const admAuth = localStorage.getItem('lpg_admin_auth') === 'true';

                    const srvScreen = document.getElementById('authScreenServer');
                    const admScreen = document.getElementById('authScreenAdmin');
                    const mainPanel = document.getElementById('adminPanelMain');

                    if (srvScreen) srvScreen.style.display = 'none';
                    if (admScreen) admScreen.style.display = 'none';
                    if (mainPanel) mainPanel.style.display = 'none';

                    if (!srvAuth) {
                        if (srvScreen) srvScreen.style.display = 'block';
                    } else if (!admAuth) {
                        if (admScreen) admScreen.style.display = 'block';
                    } else {
                        if (mainPanel) mainPanel.style.display = 'block';
                    }
                }

                window.onload = evaluateAuth;

                function showToast(msg) {
                    const toast = document.getElementById('toastBanner');
                    toast.innerText = msg;
                    toast.style.display = 'block';
                    setTimeout(() => { toast.style.display = 'none'; }, 3500);
                }

                function updatePreview() {
                    try {
                        const arr = JSON.parse(document.getElementById('rewardsJson').value);
                        let html = "<ul>";
                        arr.forEach(r => {
                            const icon = r.isWinner ? "🎁" : "❌";
                            html += "<li>" + icon + " " + r.text + (r.url ? " (" + r.url + ")" : "") + "</li>";
                        });
                        html += "</ul>";
                        document.getElementById('wheelPreview').innerHTML = html;
                    } catch(e) {
                        document.getElementById('wheelPreview').innerHTML = "<span style='color:red;'>Format JSON invalide</span>";
                    }
                }

                function filterUsers() {
                    const query = document.getElementById('userSearchInput').value.toLowerCase();
                    const rows = document.getElementsByClassName('user-row');
                    for (let r of rows) {
                        const data = r.getAttribute('data-search');
                        if (data.includes(query)) {
                            r.style.display = '';
                        } else {
                            r.style.display = 'none';
                        }
                    }
                }

                function filterMerchantsList() {
                    const query = document.getElementById('merchantSearchInput').value.toLowerCase();
                    const rows = document.getElementsByClassName('merchant-row');
                    for (let r of rows) {
                        const data = r.getAttribute('data-search');
                        if (data.includes(query)) {
                            r.style.display = '';
                        } else {
                            r.style.display = 'none';
                        }
                    }
                }

                function toggleSelectAllMerchants(cb) {
                    const checkboxes = document.getElementsByClassName('merchant-cb');
                    for (let c of checkboxes) {
                        c.checked = cb.checked;
                    }
                }

                async function resetMerchantPwd(merchantId) {
                    if (!confirm("Réinitialiser le mot de passe du compte marchand " + merchantId + " ?")) return;
                    try {
                        const res = await fetch('/api/admin/merchant/reset-password', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ merchantId: merchantId, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Mot de passe réinitialisé !');
                        setTimeout(() => location.reload(), 1500);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function deleteSingleMerchant(merchantId) {
                    if (!confirm("Supprimer le compte marchand " + merchantId + " ?")) return;
                    try {
                        const res = await fetch('/api/admin/merchant/delete', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ merchantId: merchantId, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Compte supprimé !');
                        setTimeout(() => location.reload(), 1500);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function deleteSelectedMerchants() {
                    const checkboxes = document.querySelectorAll('.merchant-cb:checked');
                    const selected = Array.from(checkboxes).map(c => c.value);
                    if (selected.length === 0) {
                        alert("Veuillez cocher au moins un compte marchand à supprimer.");
                        return;
                    }
                    if (!confirm("Supprimer les " + selected.length + " compte(s) marchand(s) sélectionné(s) ?")) return;
                    try {
                        const res = await fetch('/api/admin/merchant/delete', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ merchantIds: selected, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Comptes supprimés !');
                        setTimeout(() => location.reload(), 1500);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function postActivateCard(e) {
                    e.preventDefault();
                    const code = document.getElementById('gcCode').value;
                    const amount = Number(document.getElementById('gcAmount').value);
                    try {
                        const res = await fetch('/api/merchant/giftcard/activate', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ code: code, amount: amount, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Carte activée !');
                        if (json.status === 'success') setTimeout(() => location.reload(), 1500);
                    } catch(err) {
                        showToast('Erreur : ' + err.message);
                    }
                }

                async function dissociateEmail(userId) {
                    if (!confirm("Dissocier l'adresse e-mail de l'utilisateur " + userId + " ?")) return;
                    try {
                        const res = await fetch('/api/admin/dissociate-email', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ userId: userId, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'E-mail dissocié !');
                        setTimeout(() => location.reload(), 1500);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function banUserModal(userId, type) {
                    const reason = prompt("Précisez la raison / motif du bannissement pour " + userId + " :", "Violation des règles de la boutique");
                    if (reason === null) return;

                    let hours = 24;
                    if (type === 'temp') {
                        const hoursInput = prompt("Précisez la durée du bannissement en heures (ex: 24, 48) :", "24");
                        if (hoursInput === null) return;
                        hours = Number(hoursInput) || 24;
                    }

                    try {
                        const res = await fetch('/api/admin/ban', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ userId: userId, type: type, durationHours: hours, reason: reason, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Utilisateur banni !');
                        setTimeout(() => location.reload(), 1500);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function unbanUser(userId) {
                    if (!confirm("Souhaitez-vous vraiment débannir l'utilisateur " + userId + " ?")) return;
                    try {
                        const res = await fetch('/api/admin/unban', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ userId: userId, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Utilisateur débanni !');
                        setTimeout(() => location.reload(), 1500);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function deleteReview(id) {
                    if (!confirm("Supprimer cet avis ?")) return;
                    try {
                        const res = await fetch('/api/reviews/delete', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ id: id, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Avis supprimé !');
                        setTimeout(() => location.reload(), 1000);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function generateMerchantPdfCard() {
                    const nameInput = document.getElementById('merchantNameInput');
                    const fullName = nameInput ? nameInput.value : '';
                    try {
                        const res = await fetch('/api/admin/merchant/generate', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ fullName: fullName, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        if (json.status === 'success') {
                            document.getElementById('merchantLinkResult').innerHTML = "ID: <strong>" + json.merchantId + "</strong> | Mdp Temp: <strong>" + json.tempCode + "</strong><br>Lien : <a href='" + json.setupLink + "' target='_blank' style='color:#81d4fa;'>" + json.setupLink + "</a><br><a href='" + json.printCardUrl + "' target='_blank' style='display:inline-block;margin-top:8px;background:#008060;color:#fff;padding:8px 12px;border-radius:4px;text-decoration:none;'>🖨️ Télécharger / Imprimer la Carte PDF (QR Code)</a>";
                            showToast("Carte d'invitation générée avec succès !");
                            setTimeout(() => location.reload(), 2000);
                        } else {
                            showToast("Erreur : " + (json.message || "Inconnue"));
                        }
                    } catch(e) {
                        showToast("Erreur : " + e.message);
                    }
                }

                async function postData(event, url, dataObj) {
                    event.preventDefault();
                    dataObj.secret_key = 'lpdev69';
                    try {
                        const res = await fetch(url, {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({
                                ...dataObj,
                                secret_key: 'lpdev69'
                            })
                        });
                        const json = await res.json();
                        showToast(json.message || 'Action enregistrée !');
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                async function postReply(id, replyText) {
                    try {
                        const res = await fetch('/api/support/reply', {
                            method: 'POST',
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ id: id, reply: replyText, secret_key: 'lpdev69' })
                        });
                        const json = await res.json();
                        showToast('Réponse envoyée !');
                        setTimeout(() => location.reload(), 1000);
                    } catch(e) {
                        showToast('Erreur : ' + e.message);
                    }
                }

                function stopAllEvents() {
                    fetch('/api/admin-abuse/stop', {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify({secret_key: 'lpdev69'})
                    }).then(r=>r.json()).then(d => {
                        showToast(d.message || 'Événements arrêtés.');
                        setTimeout(() => location.reload(), 1500);
                    });
                }

                updatePreview();
                document.getElementById('rewardsJson').addEventListener('input', updatePreview);
            </script>
        </body>
        </html>
    `);
});

// GESTION GLOBALE ERREURS API (Garantit du JSON au lieu de HTML 404/500)
app.use('/api', (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(404).json({ status: 'error', message: `Route API introuvable : ${req.method} ${req.url}` });
});

app.use((err, req, res, next) => {
    addLog(`[ SERVER ERROR ] ${err.message}`);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(500).json({ status: 'error', message: err.message || 'Erreur interne du serveur' });
});

app.listen(PORT, () => {
    addLog(`Serveur démarré sur le port ${PORT}`);
});
