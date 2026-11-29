# Optical Physics and Mathematical Foundations

## 1. Snell's Law Vector Formulation

When a light ray passes across the interface between air ($n_1 \approx 1.0$) and glass ($n_2 \approx 1.52$), the direction changes according to Snell's Law. In 3D vector form:

$$\vec{T} = \eta \vec{I} + \left( \eta \cos \theta_i - \sqrt{1 - \eta^2 (1 - \cos^2 \theta_i)} \right) \vec{N}$$

Where:
- $\vec{I}$ is the normalized incident ray from the viewer into the surface.
- $\vec{N}$ is the normalized surface normal.
- $\eta = \frac{n_1}{n_2}$ is the ratio of refractive indices.
- $\cos \theta_i = -\vec{N} \cdot \vec{I}$.
- If $1 - \eta^2 (1 - \cos^2 \theta_i) < 0$, **Total Internal Reflection (TIR)** occurs, and the refracted ray is replaced by a specular reflection vector $\vec{R} = \text{reflect}(\vec{I}, \vec{N})$.

## 2. Cauchy's Chromatic Dispersion

Refractive index varies as a function of light wavelength $\lambda$:

$$n(\lambda) = A + \frac{B}{\lambda^2}$$

For optical crown glass:
- $A \approx 1.5046$
- $B \approx 0.00420 \, \mu\text{m}^2$

Evaluating at primary spectral wavelengths:
- Red ($\lambda_R = 0.650 \, \mu\text{m}$): $n_R \approx 1.5145$
- Green ($\lambda_G = 0.532 \, \mu\text{m}$): $n_G \approx 1.5194$
- Blue ($\lambda_B = 0.450 \, \mu\text{m}$): $n_B \approx 1.5253$

Because $n_B > n_G > n_R$, Blue bends more sharply than Red, producing the signature chromatic aberration and rainbow caustics at curved chamfer boundaries.

## 3. Continuous Curvature Squircle Geometry

Standard rounded rectangles produce discontinuous surface derivatives at the transition between straight edges and circular arcs (radius discontinuity). To match Apple's modern continuous-curvature surfaces, the engine utilizes a generalized superellipse SDF:

$$\left(\frac{|x|}{a}\right)^p + \left(\frac{|y|}{b}\right)^p \le 1$$

With curvature power $p = 4.0$. The glass lens height $z(x, y)$ is evaluated along the bevel band:

$$z(d) = \text{thickness} \cdot \sqrt{1 - \left(1 - \frac{d}{\text{bevel}}\right)^2}$$

Analytic finite-difference gradients $\nabla z = \left( \frac{\partial z}{\partial x}, \frac{\partial z}{\partial y} \right)$ yield the 3D surface normal:

$$\vec{N} = \text{normalize}\left(-\frac{\partial z}{\partial x}, -\frac{\partial z}{\partial y}, 1\right)$$

## 4. Schlick's Fresnel Reflectance

Reflectance increases dramatically at grazing angles:

$$R(\theta) = R_0 + (1 - R_0)(1 - \cos \theta)^5$$

Where $R_0 = \left(\frac{n_1 - n_2}{n_1 + n_2}\right)^2 \approx 0.0426$ for crown glass in air.

## 5. Microfacet GGX Specular Distribution

Highlights from pointer-tracked dynamic lights are modeled using the Trowbridge-Reitz GGX distribution:

$$D(\vec{N}, \vec{H}) = \frac{\alpha^2}{\pi \left( (\vec{N} \cdot \vec{H})^2 (\alpha^2 - 1) + 1 \right)^2}$$

Where $\alpha = \text{roughness}^2$ and $\vec{H} = \text{normalize}(\vec{L} + \vec{V})$.
