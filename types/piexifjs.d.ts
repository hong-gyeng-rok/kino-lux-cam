declare module "piexifjs" {
  export interface PiexifStatic {
    ImageIFD: { Software: number; DateTime: number; ImageWidth: number; ImageLength: number };
    ExifIFD: {
      DateTimeOriginal: number;
      DateTimeDigitized: number;
      PixelXDimension: number;
      PixelYDimension: number;
    };
    dump: (data: Record<string, unknown>) => string;
    insert: (exif: string, jpeg: string) => string;
    load: (jpeg: string) => {
      "0th"?: Record<string, string | number>;
      Exif?: Record<string, string | number>;
    };
  }

  const piexif: PiexifStatic;
  export default piexif;
}
