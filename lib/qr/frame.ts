// Each QR code holds a frame: a 36-byte header followed by part of the stream.
export const FRAME_MAGIC = [0x50, 0x54];
export const FRAME_INDEX_OFFSET = 2;
export const FRAME_COUNT_OFFSET = 3;
export const FRAME_PAYLOAD_MD5_OFFSET = 4;
export const FRAME_STREAM_MD5_OFFSET = 20;
export const MD5_LENGTH = 16;
export const FRAME_HEADER_SIZE = 36;

// Frame index and count are stored modulo this value.
export const INDEX_MODULUS = 256;

// The stream starts with the PTC name and type, then the lengths, then zlib data.
export const STREAM_NAME_LENGTH = 8;
export const STREAM_TYPE_OFFSET = 8;
export const STREAM_TYPE_LENGTH = 4;
export const STREAM_COMPRESSED_OFFSET = 12;
export const STREAM_UNCOMPRESSED_OFFSET = 16;
export const STREAM_HEADER_SIZE = 20;
