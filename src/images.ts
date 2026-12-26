const formats = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function checkBillImage(file: File): Promise<void> {
  if (!formats.has(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
  } catch {
    throw new Error('This image could not be opened. Choose another photo or screenshot.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
