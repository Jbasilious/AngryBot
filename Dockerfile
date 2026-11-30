#Build the blackjack activity page

FROM node:20-alpine AS WEB
WORKDIR /web
COPY activity/package.json ./
RUN npm install
COPY activity/ ./
RUN npm run build

#Build stage

FROM gradle:latest AS BUILD
WORKDIR /usr/app/
COPY . .
COPY --from=WEB /web/dist ./src/main/resources/activity-web
RUN gradle build

# Package stage

FROM openjdk:latest
ENV JAR_NAME=AngryBot-3.0.0-all.jar
ENV APP_HOME=/usr/app/
WORKDIR $APP_HOME
COPY --from=BUILD $APP_HOME .
EXPOSE 3001
ENTRYPOINT exec java -jar $APP_HOME/build/libs/$JAR_NAME