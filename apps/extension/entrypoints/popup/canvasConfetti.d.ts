declare module 'canvas-confetti' {
	interface confettiOrigin {
		x?: number;
		y?: number;
	}

	interface confettiShape {
		readonly type: string;
	}

	interface confettiTextShape {
		text: string;
		scalar?: number;
	}

	interface confettiOptions {
		particleCount?: number;
		spread?: number;
		startVelocity?: number;
		decay?: number;
		gravity?: number;
		drift?: number;
		scalar?: number;
		ticks?: number;
		colors?: string[];
		shapes?: confettiShape[];
		flat?: boolean;
		angle?: number;
		origin?: confettiOrigin;
		zIndex?: number;
		disableForReducedMotion?: boolean;
	}

	interface confettiGlobalOptions {
		resize?: boolean;
		useWorker?: boolean;
	}

	interface confettiInstance {
		(options?: confettiOptions): Promise<null> | null;
		reset: () => void;
	}

	interface confettiApi extends confettiInstance {
		create: (canvas: HTMLCanvasElement, options?: confettiGlobalOptions) => confettiInstance;
		shapeFromText: (options: confettiTextShape) => confettiShape;
	}

	const confetti: confettiApi;

	export type {
		confettiOptions,
		confettiGlobalOptions,
		confettiInstance,
		confettiShape,
	};

	export default confetti;
}
