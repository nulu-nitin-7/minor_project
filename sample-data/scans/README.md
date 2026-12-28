# Sample scans

**How to use them:** open **Scan check** on the website, choose the kind of scan and add a picture from the folder with the same name. The first scan after a start takes longer, because the model has to load.

The name of each file says what the scan really shows. The score is what the website answers.

## Chest X-ray

X-rays of children. A score of 0.50 or more means it looks like pneumonia.

| File | Really shows | Score |
|---|---|---|
| chest-pneumonia-1, -2, -3 | Pneumonia | 1.00, 0.99, 1.00 |
| chest-normal-1, -2, -3 | Normal lungs | 0.00, 0.00, 0.00 |

## Thyroid ultrasound

A score above 0.50 means it looks like a malignant lump.

| File | Really shows | Score |
|---|---|---|
| thyroid-malignant-1, -2, -3 | Malignant lump | 0.90, 0.74, 0.70 |
| thyroid-benign-1, -2, -3 | Benign lump | 0.19, 0.03, 0.06 |

## Breast ultrasound

The website names the closest match.

| File | Really shows | Closest match |
|---|---|---|
| breast-malignant-1, -2 | Malignant lump | Malignant |
| breast-benign-1, -2 | Benign lump | Benign |
| breast-normal-1, -2 | No lump | Normal |

## Brain MRI

The website names the closest match.

| File | Really shows | Closest match |
|---|---|---|
| brain-tumour-1, -3 | Tumour (meningioma) | Tumour |
| brain-tumour-2 | Tumour (pituitary gland) | Tumour |
| brain-no-tumour-1, -2, -3 | No tumour | No tumour |

## Answered wrongly

Four scans the models get wrong. They help to explain why a result is a pattern score and not a diagnosis.

| File | Really shows | What the website says |
|---|---|---|
| thyroid-benign | Benign lump | Looks malignant, 0.67 |
| thyroid-malignant | Malignant lump | Does not look malignant, 0.33 |
| brain-tumour | Tumour (glioma) | No tumour |
| brain-no-tumour | No tumour | Refused: not recognised as a brain MRI |

## How they were chosen

The scans in the first four folders were picked from those that the models answer correctly, so they say nothing about how often a model is right. For that, see [model-training/README.md](../../model-training/README.md).

The chest X-rays are from the test part of their collection, so the model has never seen them. The breast scans come from the collection the breast model learned from, so it may know them. For the thyroid and brain scans this is not known, because the original projects did not list the pictures they used.

## Where they come from

The scans are public research data without names. They were saved again as PNG files, without any extra information in the file.

| Scans | Collection | Pictures used | Licence |
|---|---|---|---|
| Chest | PneumoniaMNIST, [zenodo.org/records/10519652](https://zenodo.org/records/10519652) (Kermany et al., prepared by MedMNIST) | Test part: 0, 2, 4 (pneumonia); 3, 19, 20 (normal) | CC BY 4.0 |
| Thyroid | TN5000, [doi.org/10.1038/s41597-025-05757-4](https://doi.org/10.1038/s41597-025-05757-4) | 000955, 003733, 003036 (malignant); 000339, 000349, 003545 (benign); 000093, 001503 (answered wrongly) | CC BY 4.0 |
| Breast | BUSI (Al-Dhabyani et al., 2020), copy at [huggingface.co](https://huggingface.co/datasets/gymprathap/Breast-Cancer-Ultrasound-Images-Dataset) | Rows 891, 893 (malignant); 0, 2 (benign); 1312, 1314 (normal) | The copy says CC BY 4.0 |
| Brain | BRISC 2025 (Fateh et al.), [data.mendeley.com/datasets/c7dj4pwhcv](https://data.mendeley.com/datasets/c7dj4pwhcv) | Test part: 00257, 00701, 00258 (tumour); 00563, 00565, 00568 (no tumour); 00001, 00561 (answered wrongly) | CC BY 4.0 |
