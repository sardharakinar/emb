const { Router } = require('express');
const controller = require('../controllers/master-data.controller');
const validate = require('../middlewares/validate');
const schemas = require('../validators/master-data.validators');

const router = Router();

router.get('/categories', controller.categories);
router.get('/locations', validate(schemas.listLocations), controller.locations);
router.get('/master-data', validate(schemas.listMasterData), controller.masterData);
router.get('/settings/public', controller.publicSettings);

module.exports = router;
