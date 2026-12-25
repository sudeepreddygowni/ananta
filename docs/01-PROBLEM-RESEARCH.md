# 01. Problem research

Checked 25 December 2026. "Read" means we read the abstract or paper. "Snippet" means we saw only a search extract.

## The problem

People often meet a high-stakes conversation for the first time when it counts. Reading advice does not rehearse the moment of being asked a hard follow-up. Practice with another person is useful but needs someone available, skilled and willing to repeat the same moment.

## What the evidence supports

| Finding | Detail | Limits | Source |
| --- | --- | --- | --- |
| Simulated interviews improved skill, confidence and anxiety | Randomised trial, N=90. Interview skill p=0.006, confidence p=0.013, anxiety p=0.019 | Participants had serious mental illness and were in supported employment. **Overall employment did not differ significantly** (43% vs 28%) | [Smith et al. 2022](https://doi.org/10.1176/appi.ps.202100516), abstract read |
| More practice trials went with more job offers | Follow-up of trainees (N=39) and a comparison group (N=12). Offers 51% vs 25%; odds ratio 1.41 per completed trial | Very small comparison group; same specific population; authors call it preliminary | [Smith et al. 2015](https://doi.org/10.1176/appi.ps.201400504), abstract read |
| Coached negotiation practice improved an objective result | N=374. Second-negotiation price: $7,528 with targeted feedback, $7,751 with other feedback, $7,827 with none (lower is better for buyers), p<0.001 | US crowdworkers buying a simulated car from a bot; no later or real-world test | [ACE, EMNLP 2024](https://arxiv.org/abs/2410.01555), paper read in part |
| AI coaching can reduce fear of negotiating | N=267. Fear fell more than with a generic chatbot | Small effect; a plain handbook scored better on usability and empowerment; participants did not actually negotiate | [Trucey, 2025](https://arxiv.org/abs/2509.22545), paper read in part |
| Interview anxiety relates to worse interview performance | Meta-analysis, r = −.19 | Correlation, not cause | [Powell et al. 2018](https://doi.org/10.1037/cbs0000108), snippet |
| Many Indian graduates who apply for jobs are not rated employable | 42.6% rated employable, over 1M students from 2,700+ campuses | Published by an assessment vendor; its page does not define "employable" | [Mercer Mettl 2025](https://resources.mettl.com/research/india-graduate-skill-index-2025/), page read |

### What this means for the design

- ACE's gain came from **specific feedback on specific errors**, followed by another attempt. This is the closest support for our loop: feedback, return to the turn, try again.
- Trucey is a warning. A static handbook beat the AI coach on some measures, so a simulation must offer what a page cannot: a voice, pressure and consequences.
- Repetition mattered in the 2015 follow-up. Making a retry take seconds is a product goal, not a convenience.

### A claim we will not make

It is tempting to say Indian graduates lack communication skills. A search extract of press coverage of the same Mettl report puts communication at 55.1%, the *highest* of the soft skills listed (we could not open the article to confirm). We will not use a "communication crisis" line.

## Evidence for the speech question

- Average quality scores cannot show where prosody fails; marking problem locations adds detail ([Gutierrez et al. 2021](https://arxiv.org/abs/2107.02527), abstract read).
- Listeners often do not perceive the expression an instruction asked for. The study used five English systems and more than 165 raters ([Lin et al. 2025](https://arxiv.org/abs/2509.13989), paper read in part).

So the Voice Lab tests **intended against perceived** delivery and does not assume a control works.

## Assumptions, not yet supported

| ID | Assumption | How we will test it in the hackathon |
| --- | --- | --- |
| A1 | Our users want to practise in Hindi or mixed Hindi-English | Ask each evaluation participant which language they would use |
| A2 | Voice makes rehearsal feel more real than text | Voice Lab study 3 |
| A3 | Seeing two branches helps people choose better words | Ask participants to say what they would change and why |
| A4 | Results from clinical and US samples carry over to Indian job seekers | Cannot be tested in five days; state it as a limit |
| A5 | People will speak aloud to a browser | Record how many participants choose voice over typing |
