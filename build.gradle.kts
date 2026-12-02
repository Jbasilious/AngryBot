
plugins {
    application
    id("com.github.johnrengelman.shadow") version "7.1.2"
    // Builds the blackjack Activity page (activity/) with a Node it downloads itself, so no Node install is needed
    id("com.github.node-gradle.node") version "7.1.0"
    }
application.mainClass.set("AngryBot")
group = "org.example"
version = "3.0.0"

val jdaVersion = "5.0.0-beta.16" //



repositories {
    mavenCentral()
}

dependencies {
    implementation("net.dv8tion:JDA:$jdaVersion")
    implementation ("org.apache.opennlp:opennlp-tools:2.1.1")
    implementation ("org.mariadb.jdbc:mariadb-java-client:3.1.2")
    implementation("ch.qos.logback:logback-classic:1.5.13")
    implementation ("com.squareup.retrofit2:retrofit:2.10.0")
    implementation ("com.squareup.retrofit2:converter-scalars:2.1.0")
    implementation ("me.xdrop:fuzzywuzzy:1.4.0")
    // Blackjack Discord Activity web server (HTTP + WebSocket)
    implementation("io.javalin:javalin:6.3.0")
    implementation("com.fasterxml.jackson.core:jackson-databind:2.17.2")
}

// ---- Blackjack Activity page -------------------------------------------------------------
// `npm run build` in activity/ produces activity/dist, which is packed into the jar under
// /activity-web where BlackjackServer serves it from. Runs automatically before every jar build.
node {
    download.set(true)
    version.set("20.18.0")
    nodeProjectDir.set(file("activity"))
}

val buildActivity by tasks.registering(com.github.gradle.node.npm.task.NpmTask::class) {
    description = "Builds the blackjack Activity page into activity/dist"
    dependsOn(tasks.named("npmInstall"))
    args.set(listOf("run", "build"))
    inputs.files(fileTree("activity") { exclude("node_modules/**", "dist/**") })
    outputs.dir("activity/dist")
}

tasks.processResources {
    dependsOn(buildActivity)
    from("activity/dist") { into("activity-web") }
}

// `npm run dev` in activity/ compiles and runs the blackjack server itself and reads its jars from here.
tasks.register("blackjackDevClasspath") {
    val listing = layout.buildDirectory.file("blackjack-dev/classpath.txt")
    inputs.files(configurations.runtimeClasspath)
    outputs.file(listing)
    doLast {
        listing.get().asFile.writeText(configurations.runtimeClasspath.get().joinToString("\n"))
    }
}

tasks.withType<JavaCompile> {
    options.encoding = "UTF-8"
    options.isIncremental = true

    // Set this to the version of java you want to use,
    // the minimum required for JDA is 1.8
    sourceCompatibility = "16"
}