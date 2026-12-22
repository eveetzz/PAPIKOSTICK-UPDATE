"use strict";

const mail = require("../services/mail");

const sendExamEmail = async (req, res, ctx) => {
  res.json({ data: await mail.sendExamEmail(req.body, ctx) });
};

module.exports = { sendExamEmail };
