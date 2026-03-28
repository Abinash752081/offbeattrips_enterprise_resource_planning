const express = require('express');
const auth = require('../middleware/auth');
const {
  deleteBALeadFromSheet,
  getBALeadsFromSheet,
  getSyncStatus,
  markBALeadAsImported,
  queueSync
} = require('../utils/syncBAleads');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const leads = await getBALeadsFromSheet({
      status: req.query.status,
      search: req.query.search,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
      limit: req.query.limit
    });

    res.json({
      ok: true,
      data: leads,
      meta: {
        count: leads.length,
        sync: getSyncStatus()
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to fetch BA leads', error: error.message });
  }
});

router.post('/sync', auth, async (req, res) => {
  try {
    const result = await queueSync();
    res.status(result.queued ? 202 : 202).json({
      ok: true,
      ...result,
      sync: getSyncStatus()
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to start BA lead sync', error: error.message });
  }
});

router.get('/sync/status', auth, async (req, res) => {
  res.json({
    ok: true,
    data: getSyncStatus()
  });
});

router.post('/imported', auth, async (req, res) => {
  try {
    const sourceLeadId = String(req.body && req.body.sourceLeadId || '').trim();
    const rowIndex = Number(req.body && req.body.rowIndex);

    if (!sourceLeadId && !Number.isInteger(rowIndex)) {
      return res.status(400).json({ message: 'sourceLeadId or rowIndex is required' });
    }

    const updatedLead = await markBALeadAsImported({
      sourceLeadId,
      rowIndex,
      importedBy: req.user && req.user.email
    });

    res.json({
      ok: true,
      data: updatedLead,
      message: 'BA lead marked as imported into ERP'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to mark BA lead as imported', error: error.message });
  }
});

router.delete('/:sourceLeadId?', auth, async (req, res) => {
  try {
    const sourceLeadId = String(req.params.sourceLeadId || req.query.sourceLeadId || '').trim();
    const rowIndex = Number(req.query.rowIndex);

    if (!sourceLeadId && !Number.isInteger(rowIndex)) {
      return res.status(400).json({ message: 'sourceLeadId or rowIndex is required' });
    }

    const deletedLead = await deleteBALeadFromSheet({ sourceLeadId, rowIndex });
    res.json({
      ok: true,
      data: deletedLead,
      message: 'BA lead deleted from BALeads sheet'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Failed to delete BA lead', error: error.message });
  }
});

module.exports = router;