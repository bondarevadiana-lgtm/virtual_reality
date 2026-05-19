'use strict';

let gl;                         
let surface;                    
let shProgram;                  
let spaceball;                  

let videoElement;
let webcamTexture;
let videoLoaded = false;
let backgroundQuad; 

let camParams = {
    convergence: 10.0,
    eyeSeparation: 0.06,
    fov: 45.0,
    nearClipping: 4.0,
    farClipping: 25.0
};

function deg2rad(angle) {
    return angle * Math.PI / 180;
}

function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;
    this.iAttribVertex = gl.getAttribLocation(program, "vertex");
    this.iAttribTexCoord = gl.getAttribLocation(program, "texCoord");
    this.iModelViewProjectionMatrix = gl.getUniformLocation(program, "ModelViewProjectionMatrix");
    this.iColor = gl.getUniformLocation(program, "color");
    this.iUseTexture = gl.getUniformLocation(program, "useTexture");
    this.iTexture = gl.getUniformLocation(program, "uTexture");

    this.Use = function() {
        gl.useProgram(this.prog);
    }
}

function StereoCamera(convergence, eyeSeparation, aspectRatio, fov, nearClip, farClip) {
    this.mConvergence = convergence;
    this.mEyeSeparation = eyeSeparation;
    this.mAspectRatio = aspectRatio;
    this.mFOV = deg2rad(fov);
    this.mNearClippingDistance = nearClip;
    this.mFarClippingDistance = farClip;

    this.GetLeftMatrices = function(modelViewMatrix) {
        let top = this.mNearClippingDistance * Math.tan(this.mFOV / 2);
        let bottom = -top;

        let a = this.mAspectRatio * Math.tan(this.mFOV / 2) * this.mConvergence;
        let b = a - this.mEyeSeparation / 2;
        let c = a + this.mEyeSeparation / 2;

        let left = -b * this.mNearClippingDistance / this.mConvergence;
        let right = c * this.mNearClippingDistance / this.mConvergence;

        let projection = m4.frustum(left, right, bottom, top, this.mNearClippingDistance, this.mFarClippingDistance);
        
        let translation = m4.translation(this.mEyeSeparation / 2, 0, 0);
        let finalModelView = m4.multiply(translation, modelViewMatrix);

        return m4.multiply(projection, finalModelView);
    };

    this.GetRightMatrices = function(modelViewMatrix) {
        let top = this.mNearClippingDistance * Math.tan(this.mFOV / 2);
        let bottom = -top;

        let a = this.mAspectRatio * Math.tan(this.mFOV / 2) * this.mConvergence;
        let b = a - this.mEyeSeparation / 2;
        let c = a + this.mEyeSeparation / 2;

        let left = -c * this.mNearClippingDistance / this.mConvergence;
        let right = b * this.mNearClippingDistance / this.mConvergence;

        let projection = m4.frustum(left, right, bottom, top, this.mNearClippingDistance, this.mFarClippingDistance);
        
        let translation = m4.translation(-this.mEyeSeparation / 2, 0, 0);
        let finalModelView = m4.multiply(translation, modelViewMatrix);

        return m4.multiply(projection, finalModelView);
    };
}

function updateTexture() {
    if (videoLoaded && videoElement.readyState === videoElement.HAVE_ENOUGH_DATA) {
        gl.bindTexture(gl.TEXTURE_2D, webcamTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoElement);
    }
}

function draw() { 
    updateTexture();

    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    
    let modelView = spaceball.getViewMatrix();
    let rotateToPointZero = m4.axisRotation([0.707, 0.707, 0], 0.0); // Центрування
    let translateToPointZero = m4.translation(0, 0, -10);

    let matAccum0 = m4.multiply(rotateToPointZero, modelView);
    let matAccum1 = m4.multiply(translateToPointZero, matAccum0);

   
    let cam = new StereoCamera(
        camParams.convergence,
        camParams.eyeSeparation,
        1.0,
        camParams.fov,
        camParams.nearClipping,
        camParams.farClipping
    );

    gl.colorMask(true, false, false, false);
     
    drawBackground();
    
    let mvpLeft = cam.GetLeftMatrices(matAccum1);
    surface.Draw(shProgram, mvpLeft);
   
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.colorMask(false, true, true, false);

    drawBackground();
    
    let mvpRight = cam.GetRightMatrices(matAccum1);
    surface.Draw(shProgram, mvpRight);

    gl.colorMask(true, true, true, true);

    requestAnimationFrame(draw);
}

function drawBackground() {
    if (!videoLoaded) return;
    
    gl.disable(gl.DEPTH_TEST); 
    gl.uniform1i(shProgram.iUseTexture, 1);
    
    gl.bindTexture(gl.TEXTURE_2D, webcamTexture);
    
    let identityProj = m4.identity();
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, identityProj);
    
    backgroundQuad.DrawQuad(shProgram);
    
    gl.uniform1i(shProgram.iUseTexture, 0);
    gl.enable(gl.DEPTH_TEST);
}

function initGL() {
    let prog = createProgram(gl, vertexShaderSource, fragmentShaderSource);
    shProgram = new ShaderProgram('Basic', prog);
    shProgram.Use();

    surface = new Model(gl, 'Surface');
    backgroundQuad = new Model(gl, 'Background'); 
    
    webcamTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, webcamTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}

function initWebcam() {
    videoElement = document.getElementById("webcam");
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        .then(function (stream) {
            videoElement.srcObject = stream;
            videoElement.play();
            videoLoaded = true;
        })
        .catch(function (err) {
            console.error("Помилка доступу до веб-камери: ", err);
        });
}

function setupUI() {
    const bindSlider = (id, paramName) => {
        const slider = document.getElementById(id);
        const valDisplay = document.getElementById(id + "Val");
        slider.addEventListener("input", (e) => {
            let val = parseFloat(e.target.value);
            camParams[paramName] = val;
            valDisplay.innerText = val;
        });
    };

    bindSlider("eyeSep", "eyeSeparation");
    bindSlider("fov", "fov");
    bindSlider("nearClip", "nearClipping");
    bindSlider("convergence", "convergence");
}

function createProgram(gl, vShader, fShader) {
    let vsh = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vsh, vShader);
    gl.compileShader(vsh);
    if (!gl.getShaderParameter(vsh, gl.COMPILE_STATUS)) {
        throw new Error("Error in vertex shader:  " + gl.getShaderInfoLog(vsh));
    }
    let fsh = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if (!gl.getShaderParameter(fsh, gl.COMPILE_STATUS)) {
        throw new Error("Error in fragment shader:  " + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog, vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error("Link error in program:  " + gl.getProgramInfoLog(prog));
    }
    return prog;
}

function init() {
    let canvas;
    try {
        canvas = document.getElementById("webglcanvas");
        gl = canvas.getContext("webgl");
        if (!gl) {
            throw "Browser does not support WebGL";
        } 
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not get a WebGL graphics context.</p>";
        return;
    }
    try {
        initGL();  
        initWebcam();
        setupUI();
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not initialize: " + e + "</p>";
        return;
    }

    spaceball = new TrackballRotator(canvas, function(){}, 0);

    draw();
}