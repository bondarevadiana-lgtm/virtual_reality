AFRAME.registerComponent('parabola-surface', {
    schema: {
        k: { type: 'number', default: 0.5 },
        segments: { type: 'number', default: 30 }
    },

    init: function () {
        const data = this.data;
        const k = data.k;
        const segments = data.segments;


        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const indices = [];

        const u_min = -1.0;
        const u_max = 2.0;
        const du = (u_max - u_min) / segments;
        const dv = (2 * Math.PI) / segments;


        for (let i = 0; i <= segments; i++) {
            let u = u_min + i * du;
            for (let j = 0; j <= segments; j++) {
                let v = j * dv;

                let r = k * u * u; 
                let y = u;        
                let x = r * Math.cos(v);
                let z = r * Math.sin(v);

                vertices.push(x, y, z);
            }
        }

        const indexMap = (i, j) => i * (segments + 1) + j;
        for (let i = 0; i < segments; i++) {
            for (let j = 0; j < segments; j++) {
                let p1 = indexMap(i, j);
                let p2 = indexMap(i + 1, j);
                let p3 = indexMap(i, j + 1);
                let p4 = indexMap(i + 1, j + 1);

   
                indices.push(p1, p2, p3);
                indices.push(p3, p2, p4);
            }
        }

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setIndex(indices);
        geometry.computeVertexNormals(); 


        const faceMaterial = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            opacity: 0.2,
            transparent: true,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geometry, faceMaterial);

        const wireframeGeom = new THREE.WireframeGeometry(geometry);
        const lineMaterial = new THREE.LineBasicMaterial({ 
            color: 0x00ffff,
            linewidth: 1 
        });
        const wireframe = new THREE.LineSegments(wireframeGeom, lineMaterial);

        mesh.add(wireframe);

        this.el.setObject3D('mesh', mesh);
    }
});