presentation:
	python code/presentation/presentation.py

docs:
	hugo server

test-turtle:
	cd tests/turtle && npm ci --no-audit --no-fund && npm test
