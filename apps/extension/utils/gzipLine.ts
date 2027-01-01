export const gzipLine = async (line: object): Promise<Uint8Array<ArrayBuffer>> => {
	const zipped = new Blob([`${JSON.stringify(line)}\n`]).stream().pipeThrough(new CompressionStream('gzip'));
	return new Uint8Array(await new Response(zipped).arrayBuffer());
};
