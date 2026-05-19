'use strict';

class Model {
    constructor(gl, name, uSegments = 40, vSegments = 40, k = 0.5) {
        this.gl = gl;
        this.name = name;
        this.uSegments = uSegments; 
        this.vSegments = vSegments;
        this.k = k;    

        this.iVertexBuffer = gl.createBuffer();
        this.iIndexBufferU = gl.createBuffer();
        this.iIndexBufferV = gl.createBuffer();
        this.iIndexBufferTriangles = gl.createBuffer();
        this.iTexCoordBuffer = gl.createBuffer();

        this.uIndexCount = 0;
        this.vIndexCount = 0;
        this.triangleIndexCount = 0;

        if (name === 'Background') {
            this.initQuad();
        } else {
            this.initBuffers();
        }
    }

    getSurfacePoint(u, v) {
        let r = this.k * u * u; 
        let y = u;              
        let x = r * Math.cos(v);
        let z = r * Math.sin(v);
        return [x, y, z];
    }

    initQuad() {
    
        let vertices = [
            -1.0, -1.0, 0.0,
             1.0, -1.0, 0.0,
            -1.0,  1.0, 0.0,
             1.0,  1.0, 0.0
        ];
        let texCoords = [
            1.0, 1.0,  
            0.0, 1.0,
            1.0, 0.0,
            0.0, 0.0
        ];
        
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iVertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(vertices), this.gl.STATIC_DRAW);

        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iTexCoordBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(texCoords), this.gl.STATIC_DRAW);
    }

    initBuffers() {
        let vertices = [];
        let indicesU = [];
        let indicesV = [];
        let indicesTriangles = [];
        let indexMap = (i, j) => i * (this.vSegments + 1) + j;

        const u_min = -1.0;
        const u_max = 2.0;
        const du = (u_max - u_min) / this.uSegments;
        const dv = (2 * Math.PI) / this.vSegments;

        for (let i = 0; i <= this.uSegments; i++) {
            let u = u_min + i * du;
            for (let j = 0; j <= this.vSegments; j++) {
                let v = j * dv;
                let [x, y, z] = this.getSurfacePoint(u, v);
                vertices.push(x, y, z);
            }
        }

        // Індекси ліній
        for (let j = 0; j <= this.vSegments; j++) { 
            for (let i = 0; i < this.uSegments; i++) { 
                indicesU.push(indexMap(i, j), indexMap(i + 1, j));
            }
        }
        for (let i = 0; i <= this.uSegments; i++) {
            for (let j = 0; j < this.vSegments; j++) { 
                indicesV.push(indexMap(i, j), indexMap(i, j + 1));
            }
        }

        // Індекси трикутників (для зафарбованих полігонів)
        for (let i = 0; i < this.uSegments; i++) {
            for (let j = 0; j < this.vSegments; j++) {
                let p1 = indexMap(i, j);
                let p2 = indexMap(i + 1, j);
                let p3 = indexMap(i, j + 1);
                let p4 = indexMap(i + 1, j + 1);
                
                // Створюємо 2 трикутники для кожного квада
                indicesTriangles.push(p1, p2, p3);
                indicesTriangles.push(p3, p2, p4);
            }
        }

        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iVertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(vertices), this.gl.STATIC_DRAW);
        
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.iIndexBufferU);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indicesU), this.gl.STATIC_DRAW);
        this.uIndexCount = indicesU.length;
        
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.iIndexBufferV);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indicesV), this.gl.STATIC_DRAW);
        this.vIndexCount = indicesV.length;

        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.iIndexBufferTriangles);
        this.gl.bufferData(this.gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indicesTriangles), this.gl.STATIC_DRAW);
        this.triangleIndexCount = indicesTriangles.length;
    }
 
 Draw(shProgram, mvpMatrix) {
        this.gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, mvpMatrix);

        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iVertexBuffer);
        this.gl.vertexAttribPointer(shProgram.iAttribVertex, 3, this.gl.FLOAT, false, 0, 0);
        this.gl.enableVertexAttribArray(shProgram.iAttribVertex);

        // 1. Малюємо напівпрозорі полігони: білий колір, альфа = 0.15 (15% видимості)
        // Завдяки gl.colorMask вони стануть ніжно-червоними зліва та ніжно-ціановими справа,
        // даючи легкий об'ємний тон фігурі, крізь яку видно камеру!
        this.gl.uniform4fv(shProgram.iColor, [1.0, 1.0, 1.0, 0.15]); 
        this.gl.polygonOffset(1.0, 1.0); 
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.iIndexBufferTriangles);
        this.gl.drawElements(this.gl.TRIANGLES, this.triangleIndexCount, this.gl.UNSIGNED_SHORT, 0);
        this.gl.polygonOffset(0.0, 0.0);

        // 2. Малюємо каркасну сітку (чисто білим кольором, альфа = 1.0)
        this.gl.uniform4fv(shProgram.iColor, [1.0, 1.0, 1.0, 1.0]); 

        // Малюємо Меридіани
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.iIndexBufferU);
        this.gl.drawElements(this.gl.LINES, this.uIndexCount, this.gl.UNSIGNED_SHORT, 0);

        // Малюємо Паралелі
        this.gl.bindBuffer(this.gl.ELEMENT_ARRAY_BUFFER, this.iIndexBufferV);
        this.gl.drawElements(this.gl.LINES, this.vIndexCount, this.gl.UNSIGNED_SHORT, 0);
    }

    DrawQuad(shProgram) {
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iVertexBuffer);
        this.gl.vertexAttribPointer(shProgram.iAttribVertex, 3, this.gl.FLOAT, false, 0, 0);
        this.gl.enableVertexAttribArray(shProgram.iAttribVertex);

        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iTexCoordBuffer);
        this.gl.vertexAttribPointer(shProgram.iAttribTexCoord, 2, this.gl.FLOAT, false, 0, 0);
        this.gl.enableVertexAttribArray(shProgram.iAttribTexCoord);

        this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
    }
}