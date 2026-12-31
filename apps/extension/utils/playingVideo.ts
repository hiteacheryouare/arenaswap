const haveCurrentData = 2;

export const isPlaying = (video: HTMLVideoElement | undefined): boolean => (
	video !== undefined && !video.paused && video.readyState >= haveCurrentData
);

export const playingVideo = (): HTMLVideoElement | undefined => {
	const videos = [...document.querySelectorAll('video')];
	const playing = videos.filter(isPlaying);
	return (playing.length > 0 ? playing : videos)
		.toSorted((a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight)[0];
};
