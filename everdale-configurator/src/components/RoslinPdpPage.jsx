import React from 'react';
import ProductPdpTemplate from './ProductPdpTemplate';

/**
 * Dedicated Product Detail Page for St. Paul(R) Roslin Vanity Cabinet Series.
 * Stages the cabinet inside its bespoke Bright Gallery Architectural Showroom
 * (`Showroom_Bathroom_Roslin.glb`) with honed Carrara marble floor, crisp white
 * wainscoting, matte-black towel ring + white waffle towel, and cool daylight.
 */
export default function RoslinPdpPage(props) {
  return (
    <div className="pdp-page pdp-page-roslin" data-showroom="Showroom_Bathroom_Roslin">
      <ProductPdpTemplate {...props} />
    </div>
  );
}
