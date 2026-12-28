# Thyroid ultrasound model

Health Buddy can score a thyroid ultrasound image with FibonacciNet, a small image model (380,152 parameters) that was previously a separate project. Its main layers have 21, 34, 55, 89, 144, 233 and 377 filters, which are Fibonacci numbers: each is the sum of the two before it. The result is a pattern score with a heatmap. It is not a diagnosis, and the model has not been clinically validated.

## How a scan moves through the system

1. On the **Scan check** page, the patient chooses **Thyroid ultrasound** and uploads an image. PDFs are refused. (Choosing it as the record type under **Add a report** does the same.)
2. The backend stores the file like any other record and sends it to `POST /api/scans/THYROID_ULTRASOUND` on the AI service.
3. The AI service refuses pictures that are clearly not an ultrasound (colourful, mostly white, blank or tiny). A greyscale X-ray would still get through.
4. The image is resized to 224 x 224 and scored from 0 to 1. Above 0.50 it is flagged.
5. The heatmap is stored next to the scan and served from `GET /api/records/:id/heatmap`, behind the same ownership and consent checks as the original file. Each view is audited.

A scan has no lab values, so it is left out of trends, comparison, watch indicators, the assistant and the "nothing flagged" filter. A low score is never shown as an all-clear.

| Part | File |
|---|---|
| Scoring, heatmap and wording | `ai-service/app/services/thyroid.py` |
| Checks shared by all scan models | `ai-service/app/services/imaging.py` |
| Custom model layers | `ai-service/app/services/thyroid_layers.py` |
| Model file | `ai-service/models/thyroid_cancer_model.keras` |
| Storage and access | `backend/src/controllers/records.controller.ts` |
| Scan check page | `frontend/src/pages/ScanCheck.tsx` |
| Result page | `frontend/src/components/ScanResult.tsx` |

## Reported accuracy, and why it is probably too high

From the training notebook, on 381 test images:

| | Precision | Recall |
|---|---|---|
| Benign | 0.88 | 0.82 |
| Malignant | 0.83 | 0.88 |
| Accuracy | | 0.85 |

**The test set was not independent.** The notebook balanced the classes by drawing 1,905 malignant images with replacement from 1,210, and only then split the data into training, validation and test sets. Copies of the same image therefore landed on both sides. By calculation, about 7 in 10 malignant test images also appear in the training set.

**On other scans.** On 120 public scans from another collection (TN5000, half of them malignant), the model was right for 67: 37 of 60 malignant and 30 of 60 benign.

To get a figure that can be defended: split first, keep all images from one patient on the same side, upsample only the training part, then retrain and measure again.

Look at the heatmaps critically too. On the malignant sample used during integration, the strongest areas were not on the nodule marked by the sonographer.

## Keras version

Keras 3.16.0 loads this model without an error but scores it wrongly. One batch-normalisation layer uses the current image's statistics instead of the learned ones, and a malignant sample drops from 0.97 to 0.43. Keras 3.12.0, 3.12.4, 3.13.2, 3.14.1 and 3.15.1 all agree with 3.10.0, which trained it.

`requirements-imaging.txt` therefore limits Keras to below 3.16. As a second guard, the service scores a fixed test pattern each time it loads the model and switches the feature off if the answer is wrong.

## Differences from the original project

- Images are resized with nearest-neighbour, as in training. The original app used a smoother resize the model was not trained on. The malignant sample moves from 0.76 to 0.97.
- For a low score the heatmap shows what lowered it. The original always showed what raised it.
- The score is no longer presented as a confidence percentage.
- The Word report is replaced by the PDF health summary, which includes the scan result and heatmap.
- The model is read from this repository, not downloaded at startup.
- The separate web page and Streamlit dashboard are replaced by the Health Buddy interface.

## Checks

```bash
cd ai-service && python -m pytest tests/test_thyroid.py -q
node scripts/smoke-test-scans.js        # against a running stack
```

Both use generated images. To check real scans, set `THYROID_SAMPLE_DIR` to a folder whose file names start with `0` (benign) or `1` (malignant). Eight public sample scans are in `sample-data/scans`.

The original training notebook is `model-training/09-thyroid-ultrasound.ipynb`, unchanged.
