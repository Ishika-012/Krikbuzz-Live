const express = require("express");
const { getVapidPublicKey, subscribe, unsubscribe } = require("./push.controller");

const router = express.Router();

router.get("/push/vapid-public-key", getVapidPublicKey);
router.post("/matches/:id/push/subscribe", subscribe);
router.post("/matches/:id/push/unsubscribe", unsubscribe);

module.exports = router;
