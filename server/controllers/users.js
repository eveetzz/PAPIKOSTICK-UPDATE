"use strict";

const users = require("../services/users");

const setAdminRole = async (req, res, ctx) => {
  res.json({ data: await users.setAdminRole({ ...req.body, uid: req.params.uid }, ctx) });
};

const createUser = async (req, res, ctx) => {
  res.json({ data: await users.createUser(req.body, ctx) });
};

const editUser = async (req, res, ctx) => {
  res.json({ data: await users.editUser({ ...req.body, uid: req.params.uid }, ctx) });
};

const deleteUser = async (req, res, ctx) => {
  res.json({ data: await users.deleteUser({ uid: req.params.uid }, ctx) });
};

const resetProgress = async (req, res, ctx) => {
  res.json({ data: await users.resetProgress({ uid: req.params.uid }, ctx) });
};

const setReview = async (req, res, ctx) => {
  res.json({
    data: await users.setReview({ ...req.body, uid: req.params.uid }, ctx),
  });
};

module.exports = {
  setAdminRole,
  createUser,
  editUser,
  deleteUser,
  resetProgress,
  setReview,
};
