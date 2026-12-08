class ErrorRouter {
  route(error: unknown) {
    console.error('[ErrorRouter]', error);
  }
}

const router = new ErrorRouter();

export function getErrorRouter() {
  return router;
}
