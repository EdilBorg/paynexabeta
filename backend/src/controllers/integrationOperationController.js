function controller({ integrationOperationService }) {
  function run(action) {
    return async (req, res, next) => {
      try {
        return res.json(await action(req));
      } catch (error) {
        return next(error);
      }
    };
  }

  return {
    stage1: run((req) => integrationOperationService.stage1({
      idempotencyKey: req.get('idempotency-key'),
      body: req.body
    })),
    stage2: run((req) => integrationOperationService.stage2({
      operationId: req.params.operationId,
      idempotencyKey: req.get('idempotency-key'),
      body: req.body
    })),
    stage3: run((req) => integrationOperationService.stage3({
      operationId: req.params.operationId,
      idempotencyKey: req.get('idempotency-key'),
      body: req.body
    })),
    status: run((req) => integrationOperationService.status(req.params.operationId)),
    list: run(async (req) => ({ operations: await integrationOperationService.list(req.query) })),
    events: run(async (req) => ({ events: await integrationOperationService.events(req.params.operationId) })),
    deleteData: run((req) => integrationOperationService.deleteData(req.params.operationId))
  };
}

module.exports = controller;