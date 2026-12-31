const brandColors = ['#F75C03', '#3E9BD1', '#D90368', '#00CC66', '#F1C40F'];

const celebrate = async () => {
	const confetti = (await import('canvas-confetti')).default;
	void confetti({ particleCount: 120, spread: 70, origin: { y: 0.55 }, colors: brandColors, disableForReducedMotion: true });
};

export default celebrate;
