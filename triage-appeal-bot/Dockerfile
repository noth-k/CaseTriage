FROM public.ecr.aws/lambda/python:3.12

COPY requirements.txt ${LAMBDA_TASK_ROOT}/
RUN pip install --no-cache-dir -r requirements.txt -t ${LAMBDA_TASK_ROOT}

COPY lambda_handler.py ${LAMBDA_TASK_ROOT}/
COPY models/ ${LAMBDA_TASK_ROOT}/models/
COPY repositories/ ${LAMBDA_TASK_ROOT}/repositories/
COPY services/ ${LAMBDA_TASK_ROOT}/services/

CMD ["lambda_handler.handler"]