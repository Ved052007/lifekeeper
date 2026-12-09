function retiredUpload() {
  return Response.json({ error: 'This upload endpoint has been retired. Upload documents from the Documents workspace.' }, {
    status: 410,
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export { retiredUpload as GET, retiredUpload as POST };
