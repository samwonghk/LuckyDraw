FROM node:19-alpine

RUN mkdir -p /home/node/app
WORKDIR /home/node/app
COPY ./*.json /home/node/app/
COPY ./*.js /home/node/app/
COPY ./*.html /home/node/app/
COPY ./LICENSE /home/node/app/
RUN npm install

EXPOSE 3000
CMD ["npm", "start"]