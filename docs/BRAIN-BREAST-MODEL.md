# Brain MRI and breast ultrasound model

Health Buddy can score a brain MRI or a breast ultrasound image with a small image model (TrigConv CNN) that was previously a separate project called OncoScan AI. The result is a pattern match with a heatmap. It is not a diagnosis, and the model has not been clinically validated.

**In short: do not rely on the breast result. On scans from outside its training source, the model missed 211 of 248 malignant ones.**

## How well it works

The training notebook reports 95% accuracy on 891 test images. We scored four public image collections to see how the model does on other scans.

| Images | What was measured | Result |
|---|---|---|
| Breast, the collection it was trained on (BUSI, 780 images) | Malignant scans called malignant | 177 of 210 |
| Breast, from other sources (682 images) | Malignant scans called malignant | **37 of 248** |
| | Benign or normal scans called malignant | 54 of 434 |
| Brain MRI, a different public collection (253 images) | Tumour scans called tumour | **92 of 155** |
| | Scans without a tumour called tumour | 1 of 98 |
| Brain MRI, public BRISC collection (100 images) | Tumour scans called tumour | **19 of 75**, 19 refused |
| | Scans without a tumour called no tumour | 15 of 25, 10 refused |

"From other sources" means that no near-identical picture was found in BUSI by an automatic image comparison. The brain collections were not checked for overlap with the training images, so their figures could be too high. The first two collections from other sources are re-uploads by third parties, and their labels were not checked by a clinician.

## Why the notebook figure is too high

1. **Repeated images.** The notebook drew 891 images per class with replacement, and only then split them into training and test sets. The normal breast class had 133 images, so nearly every one appears in both sets.
2. **Drawings counted as scans.** The breast collection includes black-and-white outlines of each lump, in files ending in `_mask.png`. The notebook did not remove them, and they make up about half of the benign and malignant images. The model learned to classify outlines as well as scans.

To get a model worth trusting: remove the mask files, split by patient before balancing, balance only the training part, retrain, and test on a collection from another hospital.

## How the model works

The network is small. A picture is scaled to 128 × 128 pixels and goes through a TrigConv layer with 16 filters, an ordinary convolution with 32 filters, and two dense layers that end in five scores.

The TrigConv layer is what makes it different. An ordinary convolution learns its filters during training. The TrigConv filters are fixed and never change: eight copies of a small sine wave and eight of a cosine wave, each 3 × 3 pixels. They respond to simple changes in brightness, and the layers after them learn which of those matter.

The heatmap uses Grad-CAM. It measures how strongly each of the 32 feature maps of the ordinary convolution raises the score of the closest match, and adds the maps up by that strength. Warm areas raised the score most.

## How a scan is handled

The network has five outputs: tumour and no tumour for the brain; malignant, benign and normal for the breast. The patient chooses the scan type on the **Scan check** page. If the model's strongest output belongs to the other body part, the scan is refused with a request to check the record type.

Otherwise the page shows the closest match, the score of each class for that body part and a heatmap. The figures above are kept in this document, not on the page. "Tumour" and "malignant" are flagged as something to show to a doctor. Every other result is marked as not an all-clear.

Storage, consent and access rules are the same as for thyroid scans; see [THYROID-MODEL.md](THYROID-MODEL.md).

| Part | File |
|---|---|
| Scoring, heatmap and wording | `ai-service/app/services/tumour.py` |
| Custom layer | `ai-service/app/services/tumour_layers.py` |
| Checks shared by all scan models | `ai-service/app/services/imaging.py` |
| Model file | `ai-service/models/brain_breast_model.keras` |

## Differences from the original project

- Same model and same answers: on 80 real scans both versions chose the same class every time.
- Images are read in red-green-blue order, as in training. The original app used the reverse order. Grey scans are not affected.
- The heatmap is calculated before the final softmax step, so it does not come out empty when the model is very confident. The original also swapped the heatmap's red and blue, which made the most important areas look cold.
- The score is no longer called a confidence or a diagnosis.
- The model is read from this repository, not downloaded at startup.

These parts were left out: the separate web page, the Kubernetes and GitLab deployment files, the log files, and the baseline and ResNet50 models, which the original app never used. The original training notebook is `model-training/10-brain-mri-breast-ultrasound.ipynb`, unchanged.

## Checks

```bash
cd ai-service && python -m pytest tests/test_tumour.py -q
node scripts/smoke-test-scans.js        # against a running stack
```
