export function markdownJoinerTransform<TOOLS extends Record<string, any> = Record<string, any>>() {
  return () =>
    new TransformStream<any, any>({
      transform(chunk, controller) {
        controller.enqueue(chunk);
      },
    });
}
