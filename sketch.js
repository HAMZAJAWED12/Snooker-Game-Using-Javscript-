let Engine = Matter.Engine;
let World = Matter.World;
let Bodies = Matter.Bodies;
let Body = Matter.Body;
let Mouse = Matter.Mouse;
let MouseConstraint = Matter.MouseConstraint;

let game;

function setup() {
  createCanvas(1400, 800);
  game = new Game();
  game.setup();
}

function draw() {
  game.draw();
}

function keyPressed() {
  game.handleKey(key);
}

function mousePressed() {
  game.handleMousePress();
}

class Ball {
  constructor(x, y, color, isCue, world, radius) {
    this.color = color;
    this.isCue = isCue;
    this.radius = radius;
    this.body = Bodies.circle(x, y, radius, {
      restitution: 0.6,
      friction: 0.01,
      frictionAir: 0.01,
      label: isCue ? "cue" : color,
      collisionFilter: {
        group: isCue ? -2 : 0
      }
    });
    World.add(world, this.body);
  }

  draw(diameter) {
    noStroke();
    if (this.color === "red") fill(255, 0, 0);
    else if (this.color === "yellow") fill(255, 255, 0);
    else if (this.color === "green") fill(0, 128, 0);
    else if (this.color === "sienna") fill(160, 82, 45);
    else if (this.color === "blue") fill(0, 0, 255);
    else if (this.color === "pink") fill(255, 105, 180);
    else if (this.color === "black") fill(0);
    else fill(255);
    ellipse(this.body.position.x, this.body.position.y, diameter);
  }

  remove(world) {
    World.remove(world, this.body);
  }

  isInPocket(pockets, pocketDiameter) {
    for (let i = 0; i < pockets.length; i++) {
      let dx = this.body.position.x - pockets[i].position.x;
      let dy = this.body.position.y - pockets[i].position.y;
      if (sqrt(dx * dx + dy * dy) < pocketDiameter / 2) {
        return true;
      }
    }
    return false;
  }
}

class Game {
  constructor() {
    this.engine = Engine.create();
    this.engine.gravity.y = 0;

    this.memoryMode = false;
    this.memoryCountdown = 0;
    this.memoryStartTime = 0;
    this.memoryDuration = 250; 


    this.tableWidth = 1200;
    this.tableHeight = 600;
    this.ballDiameter = this.tableHeight / 36;
    this.ballRadius = this.ballDiameter / 2;
    this.pocketDiameter = this.ballDiameter * 1.5;

    this.tableLeft = (1400 - this.tableWidth) / 2;
    this.tableTop = (800 - this.tableHeight) / 2;

    this.redBalls = [];
    this.coloredBalls = [];
    this.cueBall = null;

    this.redStartX = this.tableLeft + 870;
    this.redStartY = this.tableTop + this.tableHeight / 2;
    this.redSpacing = this.ballDiameter + 1;
    this.whiteStartX = this.tableLeft + 200;
    this.whiteStartY = this.tableTop + this.tableHeight / 2;

    this.lastPottedColor = null;
    this.errorPromptShown = false;

    this.messageText = "";
    this.messageTimer = 0;



    this.colorSpots = [
      { x: this.tableLeft + 240, y: this.tableTop + this.tableHeight / 2 + 70, c: "yellow" },
      { x: this.tableLeft + 240, y: this.tableTop + this.tableHeight / 2 - 70, c: "green" },
      { x: this.tableLeft + 240, y: this.tableTop + this.tableHeight / 2, c: "sienna" },
      { x: this.tableLeft + this.tableWidth / 2, y: this.tableTop + this.tableHeight / 2, c: "blue" },
      { x: this.tableLeft + 800, y: this.tableTop + this.tableHeight / 2, c: "pink" },
      { x: this.tableLeft + 1080, y: this.tableTop + this.tableHeight / 2, c: "black" }
    ];

    this.borders = [];
    this.pockets = [];

    this.cueStick = null;
    this.cueAngle = 0;
    this.angleStep = PI / 180 * 2;
    this.cueForce = 0.01;
    this.showCue = false;

    this.powerSlider = null;
  }

  setup() {
    this.setupTable();

    if (!this.powerSlider) {
      this.powerSlider = createSlider(0.001, 0.01, 0.005, 0.0005);
      this.powerSlider.position(20, 770);
      this.powerSlider.style('width', '150px');
    }

    let canvas = createCanvas(1400, 800);
    let mouse = Mouse.create(canvas.elt);
    let mouseControl = MouseConstraint.create(this.engine, {
      mouse: mouse,
      constraint: { stiffness: 0.05 },
      render: { visible: false }
    });
    mouseControl.mouse.pixelRatio = pixelDensity();
    World.add(this.engine.world, mouseControl);

    Matter.Events.on(this.engine, 'collisionStart', (event) => {
      let pairs = event.pairs;
      for (let i = 0; i < pairs.length; i++) {
        let bodyA = pairs[i].bodyA;
        let bodyB = pairs[i].bodyB;
    
        let labels = [bodyA.label, bodyB.label];
    
        if (labels.includes("cue")) {
          if (labels.includes("red")) {
            this.showMessage("Cue ball hit red ball");
          } else if (["yellow", "green", "sienna", "blue", "pink", "black"].some(c => labels.includes(c))) {
            this.showMessage("Cue ball hit colored ball");
          } else if (
            !["cue", "red", "yellow", "green", "sienna", "blue", "pink", "black", "white"].includes(bodyA.label) ||
            !["cue", "red", "yellow", "green", "sienna", "blue", "pink", "black", "white"].includes(bodyB.label)
          ) {
            this.showMessage("Cue ball hit cushion");
          }
        }
      }
    });
    
    
  }

  setupTable() {
    let sideW = (this.tableWidth - this.pocketDiameter) / 2;
    let sideH = this.tableHeight - this.pocketDiameter;
    let pocketMargin = this.pocketDiameter / 2.5;

    this.borders = [
      Bodies.rectangle(this.tableLeft + sideW / 2 + 10, this.tableTop + this.tableHeight - 10, sideW - 30, 20, { isStatic: true,chamfer: 8 }),
      Bodies.rectangle(this.tableLeft + this.tableWidth - sideW / 2 - 10, this.tableTop + this.tableHeight - 10, sideW - 30, 20, { isStatic: true,chamfer: 8  }),
      Bodies.rectangle(this.tableLeft + sideW / 2 + 10, this.tableTop + 10, sideW - 30, 20, { isStatic: true,chamfer: 8  }),
      Bodies.rectangle(this.tableLeft + this.tableWidth - sideW / 2 - 10, this.tableTop + 10, sideW - 30, 20, { isStatic: true,chamfer: 8  }),
      Bodies.rectangle(this.tableLeft + 10, this.tableTop + this.tableHeight / 2, 20, sideH - 25, { isStatic: true,chamfer: 8  }),
      Bodies.rectangle(this.tableLeft + this.tableWidth - 10, this.tableTop + this.tableHeight / 2, 20, sideH - 25, { isStatic: true,chamfer: 8  })
    ];

    this.pockets = [
      Bodies.circle(this.tableLeft + pocketMargin + 10, this.tableTop + pocketMargin + 10, this.pocketDiameter / 2, { isStatic: true, isSensor: true }),
      Bodies.circle(this.tableLeft + this.tableWidth / 2, this.tableTop + 10, this.pocketDiameter / 2, { isStatic: true, isSensor: true }),
      Bodies.circle(this.tableLeft + this.tableWidth - pocketMargin - 10, this.tableTop + pocketMargin + 10, this.pocketDiameter / 2, { isStatic: true, isSensor: true }),
      Bodies.circle(this.tableLeft + pocketMargin + 10, this.tableTop + this.tableHeight - pocketMargin - 10, this.pocketDiameter / 2, { isStatic: true, isSensor: true }),
      Bodies.circle(this.tableLeft + this.tableWidth / 2, this.tableTop + this.tableHeight - 10, this.pocketDiameter / 2, { isStatic: true, isSensor: true }),
      Bodies.circle(this.tableLeft + this.tableWidth - pocketMargin - 10, this.tableTop + this.tableHeight - pocketMargin - 10, this.pocketDiameter / 2, { isStatic: true, isSensor: true })
    ];

    for (let i = 0; i < this.borders.length; i++) {
      World.add(this.engine.world, this.borders[i]);
    }

    for (let i = 0; i < this.pockets.length; i++) {
      World.add(this.engine.world, this.pockets[i]);
    }
  }

  draw() {
    background("grey");
  
    fill("#8B4513");
    noStroke();
    rect(this.tableLeft - 10, this.tableTop - 10, this.tableWidth + 20, this.tableHeight + 20);
  
    fill(0, 185, 0);
    noStroke();
    rect(this.tableLeft, this.tableTop, this.tableWidth, this.tableHeight, 20);
  
    fill("gold");
    rect(this.tableLeft, this.tableTop, this.pocketDiameter, this.pocketDiameter);
    rect(this.tableLeft + this.tableWidth - this.pocketDiameter, this.tableTop, this.pocketDiameter, this.pocketDiameter);
    rect(this.tableLeft, this.tableTop + this.tableHeight - this.pocketDiameter, this.pocketDiameter, this.pocketDiameter);
    rect(this.tableLeft + this.tableWidth - this.pocketDiameter, this.tableTop + this.tableHeight - this.pocketDiameter, this.pocketDiameter, this.pocketDiameter);
    arc(this.tableLeft + this.tableWidth / 2, this.tableTop+10 , this.pocketDiameter + 10, this.pocketDiameter + 10, PI, 0);
    arc(this.tableLeft + this.tableWidth / 2, this.tableTop + this.tableHeight - 10, this.pocketDiameter + 10, this.pocketDiameter + 10, 0, PI);
  
    Engine.update(this.engine);

    // Auto-show cue stick when cue ball stops
if (this.cueBall && !this.showCue && this.isBallStopped(this.cueBall.body)) {
  this.showCue = true;
  if (this.cueStick) {
    World.remove(this.engine.world, this.cueStick);
    this.cueStick = null;
  }

  // recreate cue stick
  let cuePos = this.cueBall.body.position;
  let stickLength = 150;
  let stickThickness = 8;
  this.cueStick = Bodies.rectangle(
    cuePos.x + 100,
    cuePos.y,
    stickLength,
    stickThickness,
    {
      isStatic: true,
      isSensor: true,
      label: "cueStick",
      collisionFilter: {
        category: 0x0004,
        mask: 0x0000
      }
    }
  );
  World.add(this.engine.world, this.cueStick);
}

  
    fill("darkgreen");
    for (let i = 0; i < this.borders.length; i++) {
      this.drawVertices(this.borders[i].vertices);
    }
  
    fill(0);
    for (let i = 0; i < this.pockets.length; i++) {
      this.drawVertices(this.pockets[i].vertices);
    }
  
    this.drawDZone();

    
    for (let i = 0; i < this.redBalls.length; i++) {
      if (!this.memoryMode || (this.memoryMode && this.memoryCountdown > 0)) {
        this.redBalls[i].draw(this.ballDiameter);
      }
    }
    for (let i = 0; i < this.coloredBalls.length; i++) {
      if (!this.memoryMode || (this.memoryMode && this.memoryCountdown > 0)) {
        this.coloredBalls[i].draw(this.ballDiameter);
      }
    }
    
  
    if (this.cueBall !== null) {
      this.cueBall.draw(this.ballDiameter);
      if (this.cueBall.isInPocket(this.pockets, this.pocketDiameter)) {
        this.cueBall.remove(this.engine.world);
        this.cueBall = null;
        this.showMessage("Foul: Cue ball potted!");
      }
    }    
  
    if (this.cueBall && this.cueStick && this.showCue) {
      let cuePos = this.cueBall.body.position;
      let offsetX = -cos(this.cueAngle) * (150 / 2 + 10);
      let offsetY = -sin(this.cueAngle) * (150 / 2 + 10);
      Body.setPosition(this.cueStick, {
        x: cuePos.x + offsetX,
        y: cuePos.y + offsetY
      });
      Body.setAngle(this.cueStick, this.cueAngle);
    
      push();
      translate(this.cueStick.position.x, this.cueStick.position.y);
      rotate(this.cueAngle);
      rectMode(CENTER);
      fill(200, 150, 50);
      noStroke();
      rect(0, 0, 150, 8);
      pop();
    }
    
    
    if (this.cueBall !== null && this.showCue) {
      let cuePos = this.cueBall.body.position;
      let dx = mouseX - cuePos.x;
      let dy = mouseY - cuePos.y;
      this.cueAngle = atan2(dy, dx);
    }

    
    if (this.messageTimer > 0) {
      fill(255);
      textSize(20);
      textAlign(CENTER, CENTER);
      text(this.messageText, width / 2, 50);
      this.messageTimer--;
    }
    

    this.removePocketedBalls();
    this.cueForce = this.powerSlider.value();

    stroke(0);

    if (this.memoryMode && this.memoryCountdown > 0) {
      let remaining = ceil((this.memoryDuration - (frameCount - this.memoryStartTime)) / 60);
      fill(255);
      textSize(22);
      textAlign(CENTER, CENTER);
      text("Memorize ball positions: " + remaining + "...", width / 2, height - 60);
      this.memoryCountdown--;
    }

    if (frameCount < 600) {  // Show for first ~10 seconds
      fill(0, 100);
      rect(15, 15, 600, 400);
      fill(255);
      textSize(18);
      textAlign(LEFT, TOP);
      text(
        "  Welcome to Snooker Game!\n\n" +
        "  Instructions:\n" +
        "- Press '1', '2', or '3' to spawn red and colored balls\n" +
        "- Press 'C' to place the cue ball and cue stick\n" +
        "- Aim with mouse, adjust power with the slider\n" +
        "- Press SPACE to strike the cue ball\n\n" +
        "  Objective:\n" +
        "- Pot red and colored balls legally\n" +
        "- Avoid potting 2 colored balls consecutively (foul)\n" +
        "- Cue ball will respawn if pocketed\n\n" +
        "  Memory Mode (Extension):\n" +
        "- Press 'M' to enter Memory Potting Mode (balls hide after 3 seconds)\n" +
        "- Press 'N' to exit Memory Mode\n",
        25, 20
      );
    }


    fill(255, 255, 0);
    textSize(16);
    textAlign(LEFT, BOTTOM);
    text("Controls: 1/2/3 = Set balls | C = Cue ball & stick | Mouse = Aim | SPACE = Shoot | M/N = Memory Mode | Slider = Power", 20, height - 40);

    this.drawPredictiveLine();
    
  }
  
  drawPredictiveLine() {
    if (!this.cueBall || !this.showCue) return;
  
    let start = this.cueBall.body.position;
    let angle = this.cueAngle;
    let lineLength = this.tableHeight; 
  
    let endX = start.x + cos(angle) * lineLength;
    let endY = start.y + sin(angle) * lineLength;
  
    stroke(255, 255, 0, 150);  // Yellow with transparency
    strokeWeight(2);
    drawingContext.setLineDash([10, 10]);  // Dashed line
    line(start.x, start.y, endX, endY);
    drawingContext.setLineDash([]);
  }
  
  handleKey(key) {
 
  
    if (key === "1" || key === "2" || key === "3") {
      for (let i = 0; i < this.redBalls.length; i++) {
        this.redBalls[i].remove(this.engine.world);
      }
      for (let i = 0; i < this.coloredBalls.length; i++) {
        this.coloredBalls[i].remove(this.engine.world);
      }
      this.redBalls = [];
      this.coloredBalls = [];
    }
  
    if (key === "1") this.setupStandardBalls();
    if (key === "2") this.setupRandomRedBalls(true);
    if (key === "3") this.setupRandomRedBalls(false);
  
    if (key === "c" || key === "C") {
      if (this.cueBall) this.cueBall.remove(this.engine.world);
      this.cueBall = new Ball(this.whiteStartX, this.whiteStartY, "white", true, this.engine.world, this.ballRadius);
    }


    if (key === 's' || key === 'S') {
      if (this.cueBall) {
        if (this.cueStick) World.remove(this.physics.world, this.cueStick);
        this.showCue = true;
        this.createCueStick();  // <== CALL HERE
      }
    }
    
  
    if (key === " ") {
      if (this.cueBall !== null && this.showCue) {
        let fx = cos(this.cueAngle) * this.cueForce;
        let fy = sin(this.cueAngle) * this.cueForce;
  
        Body.applyForce(this.cueBall.body, this.cueBall.body.position, { x: fx, y: fy });
  
        let maxSpeed = 10;
        let vx = this.cueBall.body.velocity.x;
        let vy = this.cueBall.body.velocity.y;
        Body.setVelocity(this.cueBall.body, {
          x: Math.max(Math.min(vx, maxSpeed), -maxSpeed),
          y: Math.max(Math.min(vy, maxSpeed), -maxSpeed)
        });
  
        // DO NOT REMOVE the cue stick, just stop syncing it
        this.showCue = false;
      }
    }

    if (key === 'm' || key === 'M') {
      if (!this.memoryMode && (this.redBalls.length > 0 || this.coloredBalls.length > 0)) {
        this.memoryMode = true;
        this.memoryCountdown = this.memoryDuration;
        this.memoryStartTime = frameCount;
        this.showMessage("Memory Mode: Memorize positions!");
      }
    }
    if (key === 'n' || key === 'N') {
      this.memoryMode = false;
      this.showMessage("Memory Mode: Disabled");
    }
    
  }
  
  isBallStopped(ball) {
    return abs(ball.velocity.x) < 0.05 && abs(ball.velocity.y) < 0.05;
  }
  

  drawVertices(verts) {
    beginShape();
    for (let i = 0; i < verts.length; i++) {
      vertex(verts[i].x, verts[i].y);
    }
    endShape(CLOSE);
  }

  createCueStick() {
    let cuePos = this.cueBall.body.position;
    let stickLength = 150;
    let stickThickness = 8;
  
    let offsetX = -cos(this.cueAngle) * (stickLength / 2 + 10);
    let offsetY = -sin(this.cueAngle) * (stickLength / 2 + 10);
  
    this.cueStick = Bodies.rectangle(
      cuePos.x + offsetX,
      cuePos.y + offsetY,
      stickLength,
      stickThickness,
      {
        isStatic: true,
        isSensor: true,
        label: "cueStick",
        collisionFilter: {
          category: 0x0004,
          mask: 0x0000
        }
      }
    );

    if (key === 'm' || key === 'M') {
      if (!this.memoryMode && (this.redBalls.length > 0 || this.coloredBalls.length > 0)) {
        this.memoryMode = true;
        this.memoryCountdown = this.memoryDuration;
        this.memoryStartTime = frameCount;
        this.showMessage("Memory Mode: Memorize positions!");
      }
    }
    if (key === 'n' || key === 'N') {
      this.memoryMode = false;
      this.showMessage("Memory Mode: Disabled");
    }
    
  
    World.add(this.physics.world, this.cueStick);
  }
  

  drawDZone() {
    stroke("white");
    strokeWeight(2);
    noFill();
    let dX = this.tableLeft + 240;
    line(dX, this.tableTop + 20, dX, this.tableTop + this.tableHeight - 20);
    arc(dX, this.tableTop + this.tableHeight / 2, 180, 180, HALF_PI, HALF_PI * 3);
  }

  handleMousePress() {
    if (this.cueBall !== null) {
      let dx = mouseX - this.cueBall.body.position.x;
      let dy = mouseY - this.cueBall.body.position.y;
      let distFromBall = sqrt(dx * dx + dy * dy);
      if (distFromBall < this.ballDiameter) {
        // clicked cue ball
      }
    }
  }
  setupStandardBalls() {
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i <= row; i++) {
        let x = this.redStartX + row * this.redSpacing;
        let y = this.redStartY - row * this.ballRadius + i * this.redSpacing;
        this.redBalls.push(new Ball(x, y, "red", false, this.engine.world, this.ballRadius));
      }
    }
    for (let i = 0; i < this.colorSpots.length; i++) {
      let s = this.colorSpots[i];
      this.coloredBalls.push(new Ball(s.x, s.y, s.c, false, this.engine.world, this.ballRadius));
    }
  }

  setupRandomRedBalls(coloredFixed) {
    let count = 0;
    let tries = 0;
    while (count < 15 && tries < 300) {
      let x = random(this.tableLeft + 100, this.tableLeft + this.tableWidth - 100);
      let y = random(this.tableTop + 100, this.tableTop + this.tableHeight - 100);
      let dZone = x < this.tableLeft + 240 + this.ballRadius;
      let safe = true;
      for (let i = 0; i < this.redBalls.length; i++) {
        if (dist(x, y, this.redBalls[i].body.position.x, this.redBalls[i].body.position.y) <= this.ballDiameter + 2) {
          safe = false;
        }
      }
      if (!dZone && safe) {
        this.redBalls.push(new Ball(x, y, "red", false, this.engine.world, this.ballRadius));
        count++;
      }
      tries++;
    }

    if (coloredFixed) {
      for (let i = 0; i < this.colorSpots.length; i++) {
        let s = this.colorSpots[i];
        this.coloredBalls.push(new Ball(s.x, s.y, s.c, false, this.engine.world, this.ballRadius));
      }
    }
  }

  removePocketedBalls() {
    // Remove potted red balls
    for (let i = this.redBalls.length - 1; i >= 0; i--) {
      if (this.redBalls[i].isInPocket(this.pockets, this.pocketDiameter)) {
        this.redBalls[i].remove(this.engine.world);
        this.redBalls.splice(i, 1);
        this.lastPottedColor = "red";
        this.errorPromptShown = false;  // Reset foul flag
      }
    }
  
    // Remove potted colored balls
    for (let i = this.coloredBalls.length - 1; i >= 0; i--) {
      if (this.coloredBalls[i].isInPocket(this.pockets, this.pocketDiameter)) {
        let color = this.coloredBalls[i].color;
        this.coloredBalls[i].remove(this.engine.world);
  
        // Check for foul: two colored balls potted consecutively while reds remain
        let redsRemain = this.redBalls.length > 0;
        if (redsRemain && this.lastPottedColor && this.lastPottedColor !== "red" && !this.errorPromptShown) {
          this.showMessage("Foul: Cannot pot coloured balls consecutively while red balls remain!");
          this.errorPromptShown = true;
        }
  
        this.lastPottedColor = color;
  
        if (redsRemain) {
          // Respawn colored ball if reds still exist
          for (let j = 0; j < this.colorSpots.length; j++) {
            if (this.colorSpots[j].c === color) {
              this.coloredBalls[i] = new Ball(
                this.colorSpots[j].x,
                this.colorSpots[j].y,
                color,
                false,
                this.engine.world,
                this.ballRadius
              );
              break;
            }
          }
        } else {
          // Remove permanently (final phase of game)
          this.coloredBalls.splice(i, 1);
        }
      }
    }
  }
  

  showMessage(text) {
    this.messageText = text;
    this.messageTimer = 180; // show for 3 seconds (60 frames per sec)
  }

  handleMouseClick() {
    if (this.cueBall) {
      let dx = mouseX - this.cueBall.body.position.x;
      let dy = mouseY - this.cueBall.body.position.y;
      let distFromBall = sqrt(dx * dx + dy * dy);
      if (distFromBall < game.ballRadius + 10) {
        // Allow direct positioning of cue ball
        Matter.Body.setPosition(this.cueBall.body, { x: mouseX, y: mouseY });
      }
    }
  }
  

}

function mousePressed() {
  game.handleMouseClick();
}
