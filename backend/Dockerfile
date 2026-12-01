# API de Kardexa. Las pruebas no se ejecutan aquí: van con ./mvnw verify y en CI.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
RUN mvn -B -q -Dmaven.test.skip=true package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S kardexa && adduser -S kardexa -G kardexa
COPY --from=build /src/target/kardexa-backend-*.jar app.jar
USER kardexa
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
