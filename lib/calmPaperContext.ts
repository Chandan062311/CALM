export const CALM_PAPER_CONTEXT = `
CALM (Compress And Learn More) illustrates a generation race between a next token baseline and a vector level pipeline.
Figure 1 acts as the storyboard: compress the visible chunk, predict the next latent vector, decode it back to tokens, then advance again.
Core claims from the paper:
- Reducing the number of decoding steps by a factor of K cuts latency without sacrificing fluency when the autoencoder is well trained.
- A lightweight compressor keeps context faithful while enabling vector predictions to leap over multiple tokens.
- Confidence estimators such as BrierLM guard against error accumulation by asking the model to fall back to token mode when uncertain.
Design constraints:
- The system must present the CALM loop as Compress -> Predict -> Decode -> Expand so the audience feels the acceleration.
- Highlight that conventional LMs still provide the supervision signal; CALM reuses their knowledge but changes the generation interface.
Use this knowledge to answer user questions accurately. Cite concrete mechanics from the summary above when relevant and keep explanations grounded.
`;
