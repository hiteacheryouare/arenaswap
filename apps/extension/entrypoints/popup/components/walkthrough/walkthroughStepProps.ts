export interface walkthroughStepProps {
	step: number;
	total: number;
	onNext: () => void;
	onBack: () => void;
}
