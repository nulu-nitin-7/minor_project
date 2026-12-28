# Sample data

Everything here can be used while showing Health Buddy.

| Folder | What is in it | Where to use it on the website |
|---|---|---|
| [`scans`](scans/README.md) | 28 scan pictures: six each for chest X-ray, thyroid, breast and brain, and four that the models get wrong | **Scan check** |
| [`health-checks`](health-checks/README.md) | 42 files: six people for each of the seven health checks | **Health checks**, choose a check, **Load answers from a file** |
| `to-upload` | Seven lab reports with invented values | **Add a report** |
| `demo-people` | The reports that are already in the demo accounts | Nothing to do |

The lab reports are invented and made by a script (`ai-service/scripts/generate_samples.py`). The scans and the people in the health checks come from public research data without names. Their sources and licences are in the README of each folder.
