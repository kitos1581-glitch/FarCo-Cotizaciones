/** Reduce una imagen a máx. `max` px y la devuelve como data URL (para que quepa en el almacenamiento del navegador). */
export function fileToResizedDataUrl(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      // PNG conserva transparencia; si pesa mucho, usar JPEG sobre fondo blanco
      let out = canvas.toDataURL('image/png');
      if (out.length > 250_000) {
        const c2 = document.createElement('canvas');
        c2.width = w;
        c2.height = h;
        const x = c2.getContext('2d')!;
        x.fillStyle = '#fff';
        x.fillRect(0, 0, w, h);
        x.drawImage(canvas, 0, 0);
        out = c2.toDataURL('image/jpeg', 0.85);
      }
      resolve(out);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    img.src = url;
  });
}
