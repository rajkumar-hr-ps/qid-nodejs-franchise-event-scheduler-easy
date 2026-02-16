const express = require('express');
const router = express.Router();
const presenterController = require('../controllers/presenterController');

router.get('/presenters', presenterController.listPresenters);

router.get('/presenters/:presenterId', presenterController.getPresenter);

router.post('/presenters', presenterController.createPresenter);

router.patch('/presenters/:presenterId/sessions', presenterController.assignSession);

router.get('/venues/:venueId/sessions', presenterController.getVenueSessions);

module.exports = router;
